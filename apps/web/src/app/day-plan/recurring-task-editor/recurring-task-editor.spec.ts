import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { RecurringTaskView } from '@lifehub/domain';
import { ConfirmationService, type Confirmation } from 'primeng/api';
import { awaitRequest } from '../../goals/goal-details/http-testing';
import { RecurringTaskEditor } from './recurring-task-editor';

const ROUTINES = [
  { id: 'r1', name: 'Rozciąganie 15 min', type: 'stretching', items: [] },
  { id: 'r2', name: 'Siłowy A', type: 'strength', items: [] },
];

const STRETCHING: RecurringTaskView = {
  id: 'rt-stretch',
  title: 'Rozciąganie wieczorne',
  note: 'Po kolacji',
  rhythm: { type: 'weekdays', weekdays: [0, 2, 4] },
  active: true,
  ref: {
    kind: 'routine',
    id: 'r1',
    title: 'Rozciąganie 15 min',
    url: '/training/routines/r1',
  },
};

describe('RecurringTaskEditor', () => {
  let httpMock: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideRouter([
          { path: 'day-plan/recurring', children: [] },
          { path: 'day-plan/recurring/new', component: RecurringTaskEditor },
          {
            path: 'day-plan/recurring/:id/edit',
            component: RecurringTaskEditor,
          },
        ]),
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => httpMock.verify());

  function root(): HTMLElement {
    return harness.routeNativeElement as HTMLElement;
  }

  function el(testid: string): HTMLElement | null {
    return root().querySelector(`[data-testid="${testid}"]`);
  }

  async function open(url: string): Promise<ComponentFixture<unknown>> {
    void harness.navigateByUrl(url);
    (await awaitRequest(httpMock, '/api/training/routines')).flush(ROUTINES);
    return harness.fixture;
  }

  async function openEdit(id: string): Promise<ComponentFixture<unknown>> {
    const fixture = await open(`/day-plan/recurring/${id}/edit`);
    (await awaitRequest(httpMock, '/api/day-plan/recurring-tasks')).flush([
      STRETCHING,
    ]);
    await fixture.whenStable();
    return fixture;
  }

  async function click(
    fixture: ComponentFixture<unknown>,
    element: HTMLElement | null | undefined,
  ): Promise<void> {
    element?.click();
    await fixture.whenStable();
  }

  async function type(
    fixture: ComponentFixture<unknown>,
    testid: string,
    text: string,
  ): Promise<void> {
    const input = el(testid) as HTMLInputElement | HTMLTextAreaElement;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function pickRhythmType(
    fixture: ComponentFixture<unknown>,
    label: string,
  ): Promise<void> {
    const option = [
      ...root().querySelectorAll<HTMLElement>(
        '[data-testid="rhythm-type"] .p-togglebutton',
      ),
    ].find((button) => button.textContent?.trim() === label);
    await click(fixture, option);
  }

  async function submit(fixture: ComponentFixture<unknown>): Promise<void> {
    root().querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  it('adds "Rachunki prywatne" on the 10th of every month and returns to the list', async () => {
    const fixture = await open('/day-plan/recurring/new');
    await fixture.whenStable();

    expect(root().textContent).toContain('Nowe zadanie cykliczne');
    expect(el('recurring-delete')).toBeNull();
    await type(fixture, 'recurring-title', '  Rachunki prywatne ');
    await pickRhythmType(fixture, 'Dni miesiąca');
    // Switching to month days starts on the 1st; swap it for the 10th.
    await click(fixture, el('rhythm-month-day-1'));
    await click(fixture, el('rhythm-month-day-10'));
    expect(el('recurring-schedule')?.textContent).toContain('Co miesiąc: 10.');
    await submit(fixture);

    const create = httpMock.expectOne('/api/day-plan/recurring-tasks');
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual({
      title: 'Rachunki prywatne',
      note: null,
      rhythm: { type: 'monthDays', days: [10] },
      ref: null,
    });
    create.flush({ ...STRETCHING, id: 'rt-bills', ref: null });
    await fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/day-plan/recurring');
  });

  it('asks for a name and at least one day before saving', async () => {
    const fixture = await open('/day-plan/recurring/new');
    await fixture.whenStable();

    await pickRhythmType(fixture, 'Dni tygodnia');
    await click(fixture, el('rhythm-weekday-0'));
    await submit(fixture);

    httpMock.expectNone('/api/day-plan/recurring-tasks');
    expect(el('recurring-title-error')?.textContent).toContain(
      'Wpisz nazwę zadania',
    );
    expect(el('recurring-rhythm-error')?.textContent).toContain(
      'Wybierz co najmniej jeden dzień',
    );
  });

  it('edits a template picked out of the list, keeping its Odwołanie', async () => {
    const fixture = await openEdit('rt-stretch');

    expect(root().textContent).toContain('Edytuj zadanie cykliczne');
    expect((el('recurring-title') as HTMLInputElement).value).toBe(
      'Rozciąganie wieczorne',
    );
    expect(el('recurring-routine')?.textContent).toContain(
      'Rozciąganie 15 min',
    );
    await type(fixture, 'recurring-note', '');
    await submit(fixture);

    const patch = httpMock.expectOne(
      '/api/day-plan/recurring-tasks/rt-stretch',
    );
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({
      title: 'Rozciąganie wieczorne',
      note: null,
      rhythm: { type: 'weekdays', weekdays: [0, 2, 4] },
      ref: { kind: 'routine', id: 'r1' },
    });
    patch.flush({ ...STRETCHING, note: null });
  });

  it('removes the Odwołanie when the routine is cleared', async () => {
    const fixture = await openEdit('rt-stretch');

    // The clear icon is an SVG — no `click()` of its own.
    el('recurring-routine')
      ?.querySelector('.p-select-clear-icon')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await fixture.whenStable();
    await submit(fixture);

    const patch = httpMock.expectOne(
      '/api/day-plan/recurring-tasks/rt-stretch',
    );
    expect(patch.request.body.ref).toBeNull();
    patch.flush({ ...STRETCHING, ref: null });
  });

  it('deletes the template after confirmation', async () => {
    const fixture = await openEdit('rt-stretch');
    const confirmation = harness.fixture.debugElement
      .query((node) => node.componentInstance instanceof RecurringTaskEditor)
      .injector.get(ConfirmationService);
    vi.spyOn(confirmation, 'confirm').mockImplementation(
      (options: Confirmation) => {
        options.accept?.();
        return confirmation;
      },
    );

    await click(fixture, el('recurring-delete')?.querySelector('button'));
    const remove = httpMock.expectOne(
      '/api/day-plan/recurring-tasks/rt-stretch',
    );
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null);
    await fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/day-plan/recurring');
  });

  it('says so when the edited template is gone', async () => {
    await openEdit('gone');

    expect(el('recurring-missing')).toBeTruthy();
    expect(el('recurring-form')).toBeNull();
  });
});
