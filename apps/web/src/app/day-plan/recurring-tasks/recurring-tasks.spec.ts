import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import type { RecurringTaskView } from '@lifehub/domain';
import { ConfirmationService, type Confirmation } from 'primeng/api';
import { awaitRequest } from '../../goals/goal-details/http-testing';
import { RecurringTasks } from './recurring-tasks';

function makeTemplate(
  overrides: Partial<RecurringTaskView> = {},
): RecurringTaskView {
  return {
    id: 'rt1',
    title: 'Sprawdź finanse',
    note: null,
    rhythm: { type: 'monthDays', days: [1] },
    active: true,
    ref: null,
    ...overrides,
  };
}

const TEMPLATES: RecurringTaskView[] = [
  makeTemplate({ id: 'finances' }),
  makeTemplate({
    id: 'private-bills',
    title: 'Rachunki prywatne',
    rhythm: { type: 'monthDays', days: [10] },
  }),
  makeTemplate({
    id: 'business-bills',
    title: 'Rachunki służbowe',
    rhythm: { type: 'monthDays', days: [20] },
    active: false,
  }),
  makeTemplate({
    id: 'stretch',
    title: 'Rozciąganie wieczorne',
    rhythm: { type: 'daily' },
    ref: {
      kind: 'routine',
      id: 'r1',
      title: 'Rozciąganie 15 min',
      url: '/training/routines/r1',
    },
  }),
];

describe('RecurringTasks', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RecurringTasks],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNoopAnimations(),
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  async function render(
    templates: RecurringTaskView[] = TEMPLATES,
  ): Promise<ComponentFixture<RecurringTasks>> {
    const fixture = TestBed.createComponent(RecurringTasks);
    (await awaitRequest(httpMock, '/api/day-plan/recurring-tasks')).flush(
      templates,
    );
    await fixture.whenStable();
    return fixture;
  }

  function within(
    fixture: ComponentFixture<RecurringTasks>,
    id: string,
    testid: string,
  ): HTMLElement | null {
    return (fixture.nativeElement as HTMLElement).querySelector(
      `[data-testid="recurring-${id}"] [data-testid="${testid}"]`,
    );
  }

  it('lists the templates with their Rytm, Odwołanie and pause state', async () => {
    const fixture = await render();

    expect(
      within(fixture, 'finances', 'recurring-rhythm')?.textContent?.trim(),
    ).toBe('Co miesiąc: 1.');
    expect(
      within(fixture, 'private-bills', 'recurring-rhythm')?.textContent?.trim(),
    ).toBe('Co miesiąc: 10.');
    expect(
      within(fixture, 'business-bills', 'recurring-paused'),
    ).not.toBeNull();
    expect(within(fixture, 'finances', 'recurring-paused')).toBeNull();
    expect(within(fixture, 'stretch', 'recurring-ref')?.textContent).toContain(
      'Rozciąganie 15 min',
    );
    expect(
      within(fixture, 'stretch', 'recurring-edit')?.getAttribute('href'),
    ).toBe('/day-plan/recurring/stretch/edit');
  });

  it('says so when there are no templates', async () => {
    const fixture = await render([]);

    expect(
      (fixture.nativeElement as HTMLElement).querySelector(
        '[data-testid="recurring-empty"]',
      ),
    ).not.toBeNull();
  });

  it('pauses and resumes a template', async () => {
    const fixture = await render();

    within(fixture, 'finances', 'recurring-toggle')
      ?.querySelector('button')
      ?.click();
    const pause = httpMock.expectOne('/api/day-plan/recurring-tasks/finances');
    expect(pause.request.method).toBe('PATCH');
    expect(pause.request.body).toEqual({ active: false });
    pause.flush({ ...TEMPLATES[0], active: false });
    await fixture.whenStable();
    expect(within(fixture, 'finances', 'recurring-paused')).not.toBeNull();

    within(fixture, 'business-bills', 'recurring-toggle')
      ?.querySelector('button')
      ?.click();
    const resume = httpMock.expectOne(
      '/api/day-plan/recurring-tasks/business-bills',
    );
    expect(resume.request.body).toEqual({ active: true });
    resume.flush({ ...TEMPLATES[2], active: true });
    await fixture.whenStable();
    expect(within(fixture, 'business-bills', 'recurring-paused')).toBeNull();
  });

  it('removes a template after confirmation', async () => {
    const fixture = await render();
    const confirmation = fixture.debugElement.injector.get(ConfirmationService);
    vi.spyOn(confirmation, 'confirm').mockImplementation(
      (options: Confirmation) => {
        options.accept?.();
        return confirmation;
      },
    );

    within(fixture, 'finances', 'recurring-delete')
      ?.querySelector('button')
      ?.click();
    const remove = httpMock.expectOne('/api/day-plan/recurring-tasks/finances');
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null);
    await fixture.whenStable();

    expect(
      (fixture.nativeElement as HTMLElement).querySelector(
        '[data-testid="recurring-finances"]',
      ),
    ).toBeNull();
  });

  it('shows a failed action inline', async () => {
    const fixture = await render();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    within(fixture, 'finances', 'recurring-toggle')
      ?.querySelector('button')
      ?.click();
    httpMock
      .expectOne('/api/day-plan/recurring-tasks/finances')
      .flush({ message: 'boom' }, { status: 500, statusText: 'Error' });
    await fixture.whenStable();

    expect(
      (fixture.nativeElement as HTMLElement).querySelector(
        '[data-testid="recurring-action-error"]',
      ),
    ).not.toBeNull();
  });
});
