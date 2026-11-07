import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { GoalEditability, GoalView } from '@lifehub/domain';
import { ConfirmationService, type Confirmation } from 'primeng/api';
import { ROUTE_RESOURCE } from '../../errors/error.interceptor';
import { GoalDetails } from './goal-details';
import { awaitRequest } from './http-testing';
import { ManualEntries } from './manual-entries';

@Component({ template: '' })
class GoalListStub {}

const goal = (overrides: Partial<GoalView> = {}): GoalView => ({
  id: 'goal-1',
  name: 'Sesje 2026',
  year: 2026,
  sourceKey: 'climbing.sessions',
  params: {},
  shape: 'CUMULATIVE',
  comparator: 'GTE',
  targetKind: 'FIXED',
  targetValue: 100,
  targetFactor: null,
  editability: 'OPEN',
  state: { target: 100, current: 40, achieved: false },
  display: null,
  ...overrides,
});

describe('GoalDetails', () => {
  let httpMock: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'goals', component: GoalListStub },
          { path: 'goals/:id', component: GoalDetails },
        ]),
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => httpMock.verify());

  /** Opens the screen and answers the goal + contributions requests. */
  async function open(view: GoalView | null): Promise<HTMLElement> {
    const navigation = harness.navigateByUrl('/goals/goal-1', GoalDetails);
    const goalRequest = await awaitRequest(httpMock, '/api/goals/goal-1');
    if (view) goalRequest.flush(view);
    else goalRequest.flush(null, { status: 500, statusText: 'Server Error' });
    (await awaitRequest(httpMock, '/api/goals/goal-1/contributions')).flush([]);
    if (view?.sourceKey === 'manual') {
      (await awaitRequest(httpMock, '/api/goals/goal-1/entries')).flush([]);
    }
    await navigation;
    await harness.fixture.whenStable();
    return harness.routeNativeElement as HTMLElement;
  }

  const byTestId = (element: HTMLElement, testId: string) =>
    element.querySelector<HTMLElement>(`[data-testid="${testId}"]`);

  it('renders the header with name, source label and year', async () => {
    const element = await open(goal());
    expect(byTestId(element, 'goal-name')?.textContent).toContain('Sesje 2026');
    expect(byTestId(element, 'goal-source')?.textContent).toContain(
      'Sesje wspinaczkowe · 2026',
    );
    expect(element.querySelector('lh-goal-tile')).not.toBeNull();
    expect(byTestId(element, 'contributions-empty')).not.toBeNull();
  });

  it('loads the goal as the route resource, so a 404 shows the not-found page', async () => {
    const navigation = harness.navigateByUrl('/goals/goal-1', GoalDetails);
    const goalRequest = await awaitRequest(httpMock, '/api/goals/goal-1');
    expect(goalRequest.request.context.get(ROUTE_RESOURCE)).toBe(true);
    goalRequest.flush(goal());
    (await awaitRequest(httpMock, '/api/goals/goal-1/contributions')).flush([]);
    await navigation;
  });

  it('shows the error state with a retry when the goal fails to load', async () => {
    const element = await open(null);
    expect(byTestId(element, 'goal-error')).not.toBeNull();
  });

  describe('editability', () => {
    const cases: {
      editability: GoalEditability;
      banner: string | null;
      edit: boolean;
      remove: boolean;
    }[] = [
      { editability: 'OPEN', banner: null, edit: true, remove: true },
      {
        editability: 'GRACE',
        banner:
          'Okno uzupełnień: do 31.01.2027 możesz jeszcze dodawać i poprawiać wpisy ręczne.',
        edit: false,
        remove: true,
      },
      {
        editability: 'FROZEN',
        banner: 'Cel zamrożony — tylko do odczytu.',
        edit: false,
        remove: false,
      },
    ];

    for (const { editability, banner, edit, remove } of cases) {
      it(`${editability}: banner and actions`, async () => {
        const element = await open(goal({ editability }));
        const shown = byTestId(element, 'editability-banner');
        if (banner === null) {
          expect(shown).toBeNull();
        } else {
          expect(shown?.textContent?.replace(/\s+/g, ' ').trim()).toBe(banner);
        }
        expect(byTestId(element, 'goal-edit') !== null).toBe(edit);
        expect(byTestId(element, 'goal-delete') !== null).toBe(remove);
      });
    }

    it('links "Edytuj" to the edit route', async () => {
      const element = await open(goal());
      expect(byTestId(element, 'goal-edit')?.getAttribute('href')).toBe(
        '/goals/goal-1/edit',
      );
    });
  });

  describe('manual entries section', () => {
    it('is shown for a manual goal, editable while in grace', async () => {
      const element = await open(
        goal({ sourceKey: 'manual', editability: 'GRACE' }),
      );
      expect(byTestId(element, 'manual-entries')).not.toBeNull();
      expect(byTestId(element, 'entry-add')).not.toBeNull();
    });

    it('is read-only for a frozen manual goal', async () => {
      const element = await open(
        goal({ sourceKey: 'manual', editability: 'FROZEN' }),
      );
      expect(byTestId(element, 'manual-entries')).not.toBeNull();
      expect(byTestId(element, 'entry-add')).toBeNull();
    });

    it('reloads the goal and its history after an entry change', async () => {
      await open(goal({ sourceKey: 'manual' }));
      const entries = harness.routeDebugElement?.query(
        By.directive(ManualEntries),
      );
      (entries?.componentInstance as ManualEntries).changed.emit();

      (await awaitRequest(httpMock, '/api/goals/goal-1')).flush(
        goal({ sourceKey: 'manual' }),
      );
      (await awaitRequest(httpMock, '/api/goals/goal-1/contributions')).flush(
        [],
      );
    });

    it('is absent for an automatic source', async () => {
      const element = await open(goal());
      expect(byTestId(element, 'manual-entries')).toBeNull();
    });
  });

  describe('delete goal', () => {
    function stubConfirmation(): () => Confirmation | undefined {
      const confirmation =
        harness.routeDebugElement?.injector.get(ConfirmationService);
      let request: Confirmation | undefined;
      if (!confirmation) throw new Error('ConfirmationService missing');
      vi.spyOn(confirmation, 'confirm').mockImplementation((options) => {
        request = options;
        return confirmation;
      });
      return () => request;
    }

    it('asks for confirmation, deletes and returns to the list', async () => {
      const element = await open(goal());
      const lastRequest = stubConfirmation();

      byTestId(element, 'goal-delete')?.querySelector('button')?.click();
      expect(lastRequest()?.header).toBe('Usunąć cel?');
      httpMock.expectNone({ method: 'DELETE', url: '/api/goals/goal-1' });

      lastRequest()?.accept?.();
      httpMock
        .expectOne({ method: 'DELETE', url: '/api/goals/goal-1' })
        .flush(null);
      await harness.fixture.whenStable();
      expect(TestBed.inject(Router).url).toBe('/goals');
    });

    it('stays and shows the error when the API refuses', async () => {
      const element = await open(goal());
      const lastRequest = stubConfirmation();

      byTestId(element, 'goal-delete')?.querySelector('button')?.click();
      lastRequest()?.accept?.();
      httpMock
        .expectOne({ method: 'DELETE', url: '/api/goals/goal-1' })
        .flush(
          { message: 'Goal for 2025 is FROZEN — this change is not allowed' },
          { status: 409, statusText: 'Conflict' },
        );
      await harness.fixture.whenStable();
      expect(TestBed.inject(Router).url).toBe('/goals/goal-1');
      expect(byTestId(element, 'goal-delete-error')?.textContent).toContain(
        'Nie udało się usunąć celu. Spróbuj ponownie.',
      );
    });
  });
});
