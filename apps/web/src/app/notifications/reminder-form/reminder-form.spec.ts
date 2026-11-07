import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { maskOfWeekdays, type ReminderRuleView } from '@lifehub/domain';
import type { RoutineDto } from '../../training/training.service';
import { ReminderForm } from './reminder-form';

const ROUTINES: RoutineDto[] = [
  { id: 'r1', name: 'Poranne rozciąganie', type: 'stretching', items: [] },
];

const RULE: ReminderRuleView = {
  id: 'rule-1',
  routineId: 'r1',
  routineName: 'Poranne rozciąganie',
  daysOfWeek: maskOfWeekdays([1, 3]),
  hour: 16,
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
    rule: ReminderRuleView | null,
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

  it('saves an edited rule with its weekday mask, hour and enabled flag', async () => {
    const fixture = await render(RULE);
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);

    submit(fixture);
    const request = httpMock.expectOne('/api/notifications/reminders/rule-1');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({
      routineId: 'r1',
      daysOfWeek: maskOfWeekdays([1, 3]),
      hour: 16,
      enabled: false,
    });
    request.flush(RULE);

    expect(saved).toHaveBeenCalled();
  });

  it('requires a routine before creating a rule', async () => {
    const fixture = await render(null);

    submit(fixture);
    await fixture.whenStable();

    httpMock.expectNone('/api/notifications/reminders');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector(
        '[data-testid="reminder-routine-error"]',
      )?.textContent,
    ).toContain('Wybierz rutynę');
  });
});
