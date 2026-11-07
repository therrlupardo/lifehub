import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { GoalView } from '@lifehub/domain';
import { MessageService } from 'primeng/api';
import { GradeScale } from '../../climbing/climbing.service';
import { makeGoalView } from '../goal-view.fixture';
import { GoalForm } from './goal-form';

const FRENCH: GradeScale = {
  id: 'french',
  name: 'French',
  discipline: 'ROPE',
  grades: [
    { id: 'f-6a', scaleId: 'french', rank: 10, label: '6a' },
    { id: 'f-6b', scaleId: 'french', rank: 12, label: '6b' },
    { id: 'f-7a', scaleId: 'french', rank: 16, label: '7a' },
  ],
};

const DELTA: GradeScale = {
  id: 'delta',
  name: 'Delta',
  discipline: 'BOULDER',
  grades: [{ id: 'd-5', scaleId: 'delta', rank: 5, label: '5' }],
};

/** Stand-in for the goal details screen the form navigates to. */
@Component({ template: 'details' })
class DetailsStub {}

/** The slice of the form's state the specs drive directly (PrimeNG selects). */
interface FormHandle {
  model: {
    update: (change: (model: Record<string, unknown>) => object) => void;
  };
}

describe('GoalForm', () => {
  let httpMock: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-05T12:00:00Z'));
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideRouter([
          { path: 'goals/new', component: GoalForm },
          { path: 'goals/:id/edit', component: GoalForm },
          { path: 'goals/:id', component: DetailsStub },
          { path: 'goals', component: DetailsStub },
        ]),
        MessageService,
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    httpMock.verify();
    vi.useRealTimers();
  });

  // region helpers
  function root(): HTMLElement {
    return harness.routeNativeElement as HTMLElement;
  }

  function el(testid: string): HTMLElement | null {
    return root().querySelector<HTMLElement>(`[data-testid="${testid}"]`);
  }

  function button(testid: string): HTMLButtonElement | null {
    const host = el(testid);
    return host?.tagName === 'BUTTON'
      ? (host as HTMLButtonElement)
      : (host?.querySelector('button') ?? null);
  }

  function click(testid: string): void {
    const target = button(testid);
    if (!target) throw new Error(`missing [data-testid="${testid}"]`);
    target.click();
    TestBed.tick();
  }

  function form(): FormHandle {
    return harness.routeDebugElement?.componentInstance as FormHandle;
  }

  function setModel(values: Record<string, unknown>): void {
    form().model.update((model) => ({ ...model, ...values }));
    TestBed.tick();
  }

  /** Opens `url` and answers the requests the form fires on load. */
  async function open(
    url: string,
    respond: { goal?: GoalView; scales?: GradeScale[] } = {},
  ): Promise<void> {
    await harness.navigateByUrl(url);
    TestBed.tick();
    if (respond.goal) {
      httpMock.expectOne(`/api/goals/${respond.goal.id}`).flush(respond.goal);
    }
    httpMock
      .expectOne('/api/climbing/scales')
      .flush(respond.scales ?? [FRENCH, DELTA]);
    await harness.fixture.whenStable();
    TestBed.tick();
  }

  async function saveAndAnswer(
    method: 'POST' | 'PATCH',
    url: string,
    answer: object,
  ): Promise<unknown> {
    click('save-button');
    const request = httpMock.expectOne(
      (candidate) => candidate.method === method && candidate.url === url,
    );
    request.flush(answer);
    await harness.fixture.whenStable();
    return request.request.body;
  }
  // endregion

  describe('create', () => {
    it('derives a cumulative "at least" goal for climbing sessions', async () => {
      await open('/goals/new');
      expect(button('next-button')?.disabled).toBe(true);

      click('source-climbing.sessions');
      click('next-button');
      setModel({ discipline: 'ROPE' });
      click('next-button');
      setModel({ name: 'Sesje na linie', targetValue: 40 });

      const body = await saveAndAnswer('POST', '/api/goals', { id: 'new-1' });
      expect(body).toEqual({
        name: 'Sesje na linie',
        year: 2026,
        sourceKey: 'climbing.sessions',
        params: { discipline: 'ROPE' },
        shape: 'CUMULATIVE',
        comparator: 'GTE',
        targetKind: 'FIXED',
        targetValue: 40,
      });
      expect(TestBed.inject(Router).url).toBe('/goals/new-1');
    });

    it('stores an ascents minimum grade only with its scale picked', async () => {
      await open('/goals/new');
      click('source-climbing.ascents');
      click('next-button');
      setModel({ minGradeScaleId: 'french', minGradeId: 'f-6b' });
      click('next-button');
      setModel({ name: 'Przejścia 6b+', targetValue: 100 });

      const body = (await saveAndAnswer('POST', '/api/goals', {
        id: 'new-2',
      })) as Record<string, unknown>;
      expect(body['params']).toEqual({ minGradeId: 'f-6b' });
      expect(body['shape']).toBe('CUMULATIVE');
      expect(body['comparator']).toBe('GTE');
    });

    it('derives a threshold goal whose target is a grade rank for max grade', async () => {
      await open('/goals/new');
      click('source-climbing.maxGrade');
      click('next-button');
      // The scale is required before the target step.
      expect(button('next-button')?.disabled).toBe(true);
      setModel({ scaleId: 'french' });
      click('next-button');
      expect(el('target-grade-select')).toBeTruthy();
      expect(el('target-input')).toBeNull();
      setModel({ name: '7a w tym roku', targetValue: 16 });

      const body = (await saveAndAnswer('POST', '/api/goals', {
        id: 'new-3',
      })) as Record<string, unknown>;
      expect(body).toMatchObject({
        sourceKey: 'climbing.maxGrade',
        params: { scaleId: 'french' },
        shape: 'THRESHOLD',
        comparator: 'GTE',
        targetValue: 16,
      });
    });

    it('lets manual goals pick shape and direction freely', async () => {
      await open('/goals/new?year=2027');
      click('source-manual');
      click('next-button');
      expect(el('shape-select')).toBeTruthy();
      setModel({ shape: 'THRESHOLD', comparator: 'LTE' });
      click('next-button');
      setModel({ name: 'Waga', targetValue: 72.5 });

      const body = (await saveAndAnswer('POST', '/api/goals', {
        id: 'new-4',
      })) as Record<string, unknown>;
      expect(body).toMatchObject({
        sourceKey: 'manual',
        year: 2027,
        params: {},
        shape: 'THRESHOLD',
        comparator: 'LTE',
        targetValue: 72.5,
      });
    });

    it('creates a 95% any-training attendance goal as a CALENDAR target', async () => {
      await open('/goals/new');
      click('source-training.qualifiedDays');
      click('next-button');
      expect(el('training-type-select')?.textContent).toContain(
        'Dowolny trening',
      );
      click('next-button');
      expect(el('attendance-input')).toBeTruthy();
      expect(el('target-input')).toBeNull();
      expect(el('attendance-hint')?.textContent).toContain(
        '95% z 365 dni roku 2026 to 347 dni.',
      );
      setModel({ name: 'Trening 95%' });

      const body = await saveAndAnswer('POST', '/api/goals', { id: 'new-5' });
      expect(body).toEqual({
        name: 'Trening 95%',
        year: 2026,
        sourceKey: 'training.qualifiedDays',
        params: {},
        shape: 'CUMULATIVE',
        comparator: 'GTE',
        targetKind: 'CALENDAR',
        targetFactor: 0.95,
      });
    });

    it('stores a specific training type of an attendance goal', async () => {
      await open('/goals/new');
      click('source-training.qualifiedDays');
      click('step-tab-3');
      setModel({ trainingType: 'stretching', name: 'Rozciąganie 95%' });

      const body = (await saveAndAnswer('POST', '/api/goals', {
        id: 'new-6',
      })) as Record<string, unknown>;
      expect(body['params']).toEqual({ type: 'stretching' });
    });

    it('rejects an attendance target outside 1–100%', async () => {
      await open('/goals/new');
      click('source-training.qualifiedDays');
      click('step-tab-3');
      setModel({ name: 'Frekwencja', attendancePercent: 120 });
      expect(button('save-button')?.disabled).toBe(true);
      setModel({ attendancePercent: 0 });
      expect(button('save-button')?.disabled).toBe(true);
      setModel({ attendancePercent: 90 });
      expect(button('save-button')?.disabled).toBe(false);
    });

    it('keeps save disabled until name and target are set', async () => {
      await open('/goals/new');
      click('source-climbing.sessions');
      click('step-tab-3');
      expect(button('save-button')?.disabled).toBe(true);
      setModel({ name: 'Sesje' });
      expect(button('save-button')?.disabled).toBe(true);
      setModel({ targetValue: 0 });
      expect(button('save-button')?.disabled).toBe(true);
      setModel({ targetValue: 10 });
      expect(button('save-button')?.disabled).toBe(false);
    });

    it('shows the API error inline and stays on the form', async () => {
      await open('/goals/new');
      click('source-climbing.sessions');
      click('step-tab-3');
      setModel({ name: 'Sesje', targetValue: 10 });

      click('save-button');
      httpMock.expectOne('/api/goals').flush(
        {
          statusCode: 409,
          message: 'Goal for 2026 is FROZEN — this change is not allowed',
        },
        { status: 409, statusText: 'Conflict' },
      );
      await harness.fixture.whenStable();
      TestBed.tick();

      // The server's technical reason stays out of the UI.
      const error = el('save-error')?.textContent ?? '';
      expect(error).toContain('Nie udało się zapisać celu. Spróbuj ponownie.');
      expect(error).not.toContain('FROZEN');
      expect(TestBed.inject(Router).url).toBe('/goals/new');
      expect(button('save-button')?.disabled).toBe(false);
    });
  });

  describe('edit', () => {
    const ASCENTS_GOAL = makeGoalView({
      id: 'goal-7',
      name: 'Przejścia',
      sourceKey: 'climbing.ascents',
      params: { discipline: 'ROPE', minGradeId: 'f-6a' },
      targetValue: 200,
    });

    it('prefills the goal with source and year locked', async () => {
      await open('/goals/goal-7/edit', { goal: ASCENTS_GOAL });

      expect(button('source-climbing.ascents')?.disabled).toBe(true);
      expect(
        button('source-climbing.ascents')?.getAttribute('aria-checked'),
      ).toBe('true');
      click('step-tab-3');
      expect(el('year-readonly')?.textContent?.trim()).toBe('2026');
      expect(el('year-select')).toBeNull();
      expect((el('name-input') as HTMLInputElement | null)?.value).toBe(
        'Przejścia',
      );
    });

    it('PATCHes only the changed fields and returns to the goal', async () => {
      await open('/goals/goal-7/edit', { goal: ASCENTS_GOAL });
      click('step-tab-3');
      setModel({ targetValue: 250 });

      const body = await saveAndAnswer('PATCH', '/api/goals/goal-7', {
        ...ASCENTS_GOAL,
        targetValue: 250,
      });
      // Params are unchanged: the min grade's scale was resolved from the scales.
      expect(body).toEqual({ targetValue: 250 });
      expect(TestBed.inject(Router).url).toBe('/goals/goal-7');
    });

    it('sends changed params as a whole', async () => {
      await open('/goals/goal-7/edit', { goal: ASCENTS_GOAL });
      setModel({ discipline: 'ANY', name: 'Wszystkie przejścia ' });
      click('step-tab-3');

      const body = await saveAndAnswer('PATCH', '/api/goals/goal-7', {
        ...ASCENTS_GOAL,
      });
      expect(body).toEqual({
        name: 'Wszystkie przejścia',
        params: { minGradeId: 'f-6a' },
      });
    });

    it('PATCHes a changed attendance percentage as targetFactor', async () => {
      const attendanceGoal = makeGoalView({
        id: 'goal-9',
        name: 'Rozciąganie',
        sourceKey: 'training.qualifiedDays',
        params: { type: 'stretching' },
        targetKind: 'CALENDAR',
        targetValue: null,
        targetFactor: 0.95,
      });
      await open('/goals/goal-9/edit', { goal: attendanceGoal });
      click('step-tab-3');
      setModel({ attendancePercent: 90 });

      const body = await saveAndAnswer('PATCH', '/api/goals/goal-9', {
        ...attendanceGoal,
        targetFactor: 0.9,
      });
      expect(body).toEqual({ targetFactor: 0.9 });
    });

    it('locks a goal past its year with an explanation and no save', async () => {
      await open('/goals/goal-7/edit', {
        goal: { ...ASCENTS_GOAL, year: 2025, editability: 'FROZEN' },
      });

      expect(el('goal-locked')?.textContent).toContain('Zamrożony');
      expect(el('save-button')).toBeNull();
      expect(el('step-1')).toBeNull();
    });
  });
});
