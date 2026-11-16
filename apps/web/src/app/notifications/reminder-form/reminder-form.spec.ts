import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import type { RoutineNotificationRuleView } from '@lifehub/domain';
import type { RoutineDto } from '../../training/training.service';
import { ReminderForm } from './reminder-form';

const ROUTINES: RoutineDto[] = [
  { id: 'r1', name: 'Poranne rozciąganie', type: 'stretching', items: [] },
];

const RULE: RoutineNotificationRuleView = {
  id: 'rule-1',
  kind: 'routine',
  routineId: 'r1',
  routineName: 'Poranne rozciąganie',
  rhythm: { type: 'weekdays', weekdays: [1, 3] },
  time: '16:45',
  enabled: false,
};

describe('ReminderForm', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReminderForm],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  async function render(
    rule: RoutineNotificationRuleView | null,
  ): Promise<ComponentFixture<ReminderForm>> {
    const fixture = TestBed.createComponent(ReminderForm);
    fixture.componentRef.setInput('routines', ROUTINES);
    fixture.componentRef.setInput('rule', rule);
    await fixture.whenStable();
    return fixture;
  }

  function submit(fixture: ComponentFixture<ReminderForm>): void {
    (fixture.nativeElement as HTMLElement)
      .querySelector('form')
      ?.dispatchEvent(new Event('submit'));
  }

  it('saves an edited rule with its weekdays Rytm, time and enabled flag', async () => {
    const fixture = await render(RULE);
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);

    submit(fixture);
    const request = httpMock.expectOne('/api/notifications/rules/rule-1');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({
      routineId: 'r1',
      rhythm: { type: 'weekdays', weekdays: [1, 3] },
      time: '16:45',
      enabled: false,
    });
    request.flush(RULE);

    expect(saved).toHaveBeenCalled();
  });

  it('edits a daily rule as every weekday', async () => {
    const fixture = await render({ ...RULE, rhythm: { type: 'daily' } });

    submit(fixture);
    const request = httpMock.expectOne('/api/notifications/rules/rule-1');
    expect(request.request.body.rhythm).toEqual({
      type: 'weekdays',
      weekdays: [0, 1, 2, 3, 4, 5, 6],
    });
    request.flush(RULE);
  });

  it('asks for weekdays again when editing a month-days rule', async () => {
    const fixture = await render({
      ...RULE,
      rhythm: { type: 'monthDays', days: [1] },
    });

    submit(fixture);
    await fixture.whenStable();

    httpMock.expectNone('/api/notifications/rules/rule-1');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector(
        '[data-testid="reminder-weekdays-error"]',
      )?.textContent,
    ).toContain('Wybierz co najmniej jeden dzień');
  });

  it('requires a routine before creating a rule', async () => {
    const fixture = await render(null);

    submit(fixture);
    await fixture.whenStable();

    httpMock.expectNone('/api/notifications/rules');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector(
        '[data-testid="reminder-routine-error"]',
      )?.textContent,
    ).toContain('Wybierz rutynę');
  });
});
