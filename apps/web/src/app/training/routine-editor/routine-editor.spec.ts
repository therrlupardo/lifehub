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
import type { Exercise } from '@lifehub/domain';
import { Confirmation, ConfirmationService, MessageService } from 'primeng/api';
import { awaitRequest } from '../../goals/goal-details/http-testing';
import { RoutineDto } from '../training.service';
import { RoutineEditor } from './routine-editor';

/** Stand-in for the screens the editor navigates to. */
@Component({ template: 'elsewhere' })
class ElsewhereStub {}

const KOT: Exercise = {
  id: 'ex1',
  name: 'Kot-krowa',
  description: '',
  bodyParts: ['back'],
  trainingTypes: ['stretching'],
  helpUrl: null,
};
const DESKA: Exercise = {
  id: 'ex2',
  name: 'Deska',
  description: '',
  bodyParts: ['core'],
  trainingTypes: ['stretching', 'strength'],
  helpUrl: null,
};

const ROUTINE: RoutineDto = {
  id: 'r1',
  name: 'Wieczorne rozciąganie',
  type: 'stretching',
  items: [
    {
      id: 'i1',
      order: 0,
      sets: 2,
      durationS: 45,
      reps: null,
      restS: 15,
      loadKg: null,
      exercise: KOT,
    },
    {
      id: 'i2',
      order: 1,
      sets: 1,
      durationS: null,
      reps: 8,
      restS: 0,
      loadKg: null,
      exercise: DESKA,
    },
  ],
};

describe('RoutineEditor', () => {
  let httpMock: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideRouter([
          { path: 'training/routines/new', component: RoutineEditor },
          { path: 'training/routines/:id/edit', component: RoutineEditor },
          { path: 'training/routines/:id', component: ElsewhereStub },
          { path: 'training/routines', component: ElsewhereStub },
        ]),
        MessageService,
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => httpMock.verify());

  // region helpers
  function el(testid: string): HTMLElement | null {
    return document.querySelector<HTMLElement>(`[data-testid="${testid}"]`);
  }

  function all(testid: string): HTMLElement[] {
    return Array.from(
      document.querySelectorAll<HTMLElement>(`[data-testid="${testid}"]`),
    );
  }

  function click(target: HTMLElement | null | undefined): void {
    const button =
      target?.tagName === 'BUTTON' ? target : target?.querySelector('button');
    if (!button) throw new Error('button missing');
    button.click();
    TestBed.tick();
  }

  function type(testid: string, value: string): void {
    const input = el(testid) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    TestBed.tick();
  }

  async function openEdit(): Promise<void> {
    await harness.navigateByUrl('/training/routines/r1/edit');
    TestBed.tick();
    httpMock.expectOne('/api/training/routines/r1').flush(ROUTINE);
    await harness.fixture.whenStable();
  }

  async function addFromPicker(
    exercise: Exercise,
    routineType = 'stretching',
  ): Promise<void> {
    click(el('add-exercise'));
    (
      await awaitRequest(
        httpMock,
        `/api/training/exercises?type=${routineType}`,
      )
    ).flush([KOT, DESKA]);
    await harness.fixture.whenStable();
    click(el(`exercise-option-${exercise.id}`));
    await harness.fixture.whenStable();
  }

  function itemNames(): string[] {
    return all('editor-item-0')
      .concat(all('editor-item-1'), all('editor-item-2'))
      .map(
        (item) =>
          item.querySelector('.lh-routine-editor__item-name')?.textContent ??
          '',
      )
      .map((name) => name.replace(/\s+/g, ' ').trim());
  }
  // endregion

  it('creates a routine from picked exercises with type-based defaults', async () => {
    await harness.navigateByUrl('/training/routines/new');
    await harness.fixture.whenStable();

    type('routine-name', '  Poranek ');
    await addFromPicker(KOT);

    expect(itemNames()).toEqual(['1. Kot-krowa']);
    click(el('routine-save'));

    const request = httpMock.expectOne({
      method: 'POST',
      url: '/api/training/routines',
    });
    expect(request.request.body).toEqual({
      name: 'Poranek',
      type: 'stretching',
      items: [
        {
          exerciseId: 'ex1',
          sets: 1,
          durationS: 45,
          reps: null,
          restS: 10,
          loadKg: null,
        },
      ],
    });
    request.flush({ ...ROUTINE, id: 'r9' });
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/training/routines/r9');
  });

  it('offers only exercises of the routine type and warns about items of another type', async () => {
    await openEdit();
    expect(all('item-type-mismatch')).toHaveLength(0);

    // Switch the routine to "Siła": Kot-krowa is stretching-only.
    Array.from(
      el('routine-type')?.querySelectorAll<HTMLElement>('p-togglebutton') ?? [],
    )
      .find((toggle) => toggle.textContent?.includes('Siła'))
      ?.click();
    TestBed.tick();
    await harness.fixture.whenStable();

    const warnings = all('item-type-mismatch');
    expect(warnings).toHaveLength(1);
    expect(warnings[0].textContent).toContain('„Siła”');
    expect(itemNames()).toEqual(['1. Kot-krowa', '2. Deska']);

    await addFromPicker(DESKA, 'strength');
    expect(itemNames()).toEqual(['1. Kot-krowa', '2. Deska', '3. Deska']);
  });

  it('refuses to save without a name or exercises', async () => {
    await harness.navigateByUrl('/training/routines/new');
    await harness.fixture.whenStable();

    click(el('routine-save'));
    await harness.fixture.whenStable();

    expect(el('routine-name-error')).toBeTruthy();
    expect(el('routine-items-error')).toBeTruthy();
    httpMock.expectNone('/api/training/routines');
  });

  it('reorders and removes items, keeping saved item ids', async () => {
    await openEdit();

    expect(itemNames()).toEqual(['1. Kot-krowa', '2. Deska']);
    click(all('item-up')[1]);
    expect(itemNames()).toEqual(['1. Deska', '2. Kot-krowa']);
    await addFromPicker(KOT);
    click(all('item-remove')[1]);
    expect(itemNames()).toEqual(['1. Deska', '2. Kot-krowa']);

    click(el('routine-save'));
    const request = httpMock.expectOne({
      method: 'PUT',
      url: '/api/training/routines/r1',
    });
    const body = request.request.body;
    expect(body.items.map((item: { id?: string }) => item.id)).toEqual([
      'i2',
      undefined,
    ]);
    // The rep-based item stays rep-based.
    expect(body.items[0]).toEqual(
      expect.objectContaining({ durationS: null, reps: 8 }),
    );
    request.flush(ROUTINE);
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/training/routines/r1');
  });

  it('asks for confirmation before deleting, then returns to the list', async () => {
    await openEdit();
    const confirmation =
      harness.routeDebugElement?.injector.get(ConfirmationService);
    if (!confirmation) throw new Error('ConfirmationService missing');
    let request: Confirmation | undefined;
    vi.spyOn(confirmation, 'confirm').mockImplementation((options) => {
      request = options;
      return confirmation;
    });

    click(el('routine-delete'));
    expect(request?.header).toBe('Usunąć trening?');
    httpMock.expectNone({ method: 'DELETE', url: '/api/training/routines/r1' });

    request?.accept?.();
    httpMock
      .expectOne({ method: 'DELETE', url: '/api/training/routines/r1' })
      .flush(null, { status: 204, statusText: 'No Content' });
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/training/routines');
  });

  it('shows a plain Polish message when the API rejects the routine', async () => {
    await openEdit();

    click(el('routine-save'));
    httpMock
      .expectOne({ method: 'PUT', url: '/api/training/routines/r1' })
      .flush(
        { message: 'unknown exercise(s): ex1' },
        { status: 400, statusText: 'Bad Request' },
      );
    await harness.fixture.whenStable();

    expect(el('routine-save-error')?.textContent).toContain(
      'Nie udało się zapisać treningu.',
    );
    expect(el('routine-save-error')?.textContent).not.toContain(
      'unknown exercise',
    );
  });
});
