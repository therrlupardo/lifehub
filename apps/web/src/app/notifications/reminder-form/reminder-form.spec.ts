import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import type {
  CustomNotificationRuleView,
  NotificationRuleView,
  RoutineNotificationRuleView,
} from '@lifehub/domain';
import { Confirmation, ConfirmationService } from 'primeng/api';
import type { RoutineDto } from '../../training/training.service';
import { ReminderForm } from './reminder-form';

const ROUTINES: RoutineDto[] = [
  {
    id: 'r1',
    name: 'Poranne rozciąganie',
    type: 'stretching',
    items: [
      {
        id: 'i1',
        order: 0,
        sets: 2,
        durationS: 30,
        reps: null,
        restS: 15,
        loadKg: null,
        exercise: {
          id: 'e1',
          name: 'Skłon',
          description: '',
          bodyParts: [],
          trainingTypes: ['stretching'],
          helpUrl: null,
        },
      },
    ],
  },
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

const CUSTOM_RULE: CustomNotificationRuleView = {
  id: 'custom-1',
  kind: 'custom',
  title: 'Podlej kwiaty',
  body: '',
  target: 'day-plan',
  rhythm: { type: 'weekdays', weekdays: [5] },
  time: '10:00',
  enabled: true,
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
    rule: NotificationRuleView | null,
    routines: RoutineDto[] = ROUTINES,
    kind = rule?.kind ?? 'routine',
  ): Promise<ComponentFixture<ReminderForm>> {
    const fixture = TestBed.createComponent(ReminderForm);
    fixture.componentRef.setInput('kind', kind);
    fixture.componentRef.setInput('routines', routines);
    fixture.componentRef.setInput('rule', rule);
    await fixture.whenStable();
    return fixture;
  }

  function el(
    fixture: ComponentFixture<ReminderForm>,
    testid: string,
  ): HTMLElement | null {
    return (fixture.nativeElement as HTMLElement).querySelector(
      `[data-testid="${testid}"]`,
    );
  }

  async function click(
    fixture: ComponentFixture<ReminderForm>,
    testid: string,
  ): Promise<void> {
    el(fixture, testid)?.click();
    await fixture.whenStable();
  }

  async function pickRhythmType(
    fixture: ComponentFixture<ReminderForm>,
    label: string,
  ): Promise<void> {
    const option = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
        '[data-testid="rhythm-type"] .p-togglebutton',
      ),
    ].find((button) => button.textContent?.trim() === label);
    option?.click();
    await fixture.whenStable();
  }

  function submit(fixture: ComponentFixture<ReminderForm>): void {
    (fixture.nativeElement as HTMLElement)
      .querySelector('form')
      ?.dispatchEvent(new Event('submit'));
  }

  it('saves an edited rule with its Rytm, time and enabled flag', async () => {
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

  it('keeps a month-days Rytm when editing', async () => {
    const fixture = await render({
      ...RULE,
      rhythm: { type: 'monthDays', days: [1, 'last'] },
    });

    expect(el(fixture, 'reminder-schedule')?.textContent).toContain(
      'Co miesiąc: 1., ostatni, 16:45',
    );
    submit(fixture);
    const request = httpMock.expectOne('/api/notifications/rules/rule-1');
    expect(request.request.body.rhythm).toEqual({
      type: 'monthDays',
      days: [1, 'last'],
    });
    request.flush(RULE);
  });

  it('saves a daily rule as daily and a newly picked month day', async () => {
    const fixture = await render({ ...RULE, rhythm: { type: 'daily' } });

    await pickRhythmType(fixture, 'Dni miesiąca');
    await click(fixture, 'rhythm-month-day-15');
    submit(fixture);

    const request = httpMock.expectOne('/api/notifications/rules/rule-1');
    expect(request.request.body.rhythm).toEqual({
      type: 'monthDays',
      days: [1, 15],
    });
    request.flush(RULE);
  });

  it('asks for a day when every weekday is unpicked', async () => {
    const fixture = await render(RULE);

    await click(fixture, 'rhythm-weekday-1');
    await click(fixture, 'rhythm-weekday-3');
    submit(fixture);
    await fixture.whenStable();

    httpMock.expectNone('/api/notifications/rules/rule-1');
    expect(el(fixture, 'reminder-rhythm-error')?.textContent).toContain(
      'Wybierz co najmniej jeden dzień',
    );
  });

  it('creates a rule for the first routine, daily at 08:00 by default', async () => {
    const fixture = await render(null);
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);

    expect(el(fixture, 'reminder-delete')).toBeNull();
    submit(fixture);
    const request = httpMock.expectOne('/api/notifications/rules');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      kind: 'routine',
      routineId: 'r1',
      rhythm: { type: 'daily' },
      time: '08:00',
      enabled: true,
    });
    request.flush({ ...RULE, id: 'rule-2' });

    expect(saved).toHaveBeenCalled();
  });

  it('requires a routine before creating a rule', async () => {
    const fixture = await render(null, []);

    submit(fixture);
    await fixture.whenStable();

    httpMock.expectNone('/api/notifications/rules');
    expect(el(fixture, 'reminder-routine-error')?.textContent).toContain(
      'Wybierz rutynę',
    );
  });

  it('previews the push of the picked routine', async () => {
    const fixture = await render(RULE);

    const preview = el(fixture, 'reminder-preview')?.textContent ?? '';
    expect(preview).toContain('Poranne rozciąganie');
    expect(preview).toContain('1 ćwicz');
    expect(preview).toContain('Start rutyny');
  });

  it('deletes the edited rule after confirmation', async () => {
    const fixture = await render(RULE);
    const deleted = vi.fn();
    fixture.componentInstance.deleted.subscribe(deleted);
    const confirmation = fixture.debugElement.injector.get(ConfirmationService);
    let asked: Confirmation | undefined;
    vi.spyOn(confirmation, 'confirm').mockImplementation((options) => {
      asked = options;
      return confirmation;
    });

    el(fixture, 'reminder-delete')?.querySelector('button')?.click();
    asked?.accept?.();
    httpMock
      .expectOne({ method: 'DELETE', url: '/api/notifications/rules/rule-1' })
      .flush(null, { status: 204, statusText: 'No Content' });

    expect(deleted).toHaveBeenCalled();
  });

  describe('custom kind', () => {
    async function type(
      fixture: ComponentFixture<ReminderForm>,
      testid: string,
      text: string,
    ): Promise<void> {
      const input = el(fixture, testid) as HTMLInputElement;
      input.value = text;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    }

    it('creates a Własne Przypomnienie with trimmed text, opening Kokpit by default', async () => {
      const fixture = await render(null, [], 'custom');

      await type(fixture, 'reminder-title', '  Podlej kwiaty ');
      await type(fixture, 'reminder-body', 'Te na parapecie');
      submit(fixture);

      const request = httpMock.expectOne('/api/notifications/rules');
      expect(request.request.body).toEqual({
        kind: 'custom',
        title: 'Podlej kwiaty',
        body: 'Te na parapecie',
        target: 'dashboard',
        rhythm: { type: 'daily' },
        time: '08:00',
        enabled: true,
      });
      request.flush({ ...CUSTOM_RULE, target: 'dashboard' });
    });

    it('requires a Treść', async () => {
      const fixture = await render(null, [], 'custom');

      await type(fixture, 'reminder-title', '   ');
      submit(fixture);
      await fixture.whenStable();

      httpMock.expectNone('/api/notifications/rules');
      expect(el(fixture, 'reminder-title-error')?.textContent).toContain(
        'Wpisz treść przypomnienia',
      );
    });

    it('edits the text and target without a routine', async () => {
      const fixture = await render(CUSTOM_RULE);

      expect((el(fixture, 'reminder-title') as HTMLInputElement).value).toBe(
        'Podlej kwiaty',
      );
      expect(el(fixture, 'reminder-routine')).toBeNull();
      await type(fixture, 'reminder-body', 'I zraszacz');
      submit(fixture);

      const request = httpMock.expectOne('/api/notifications/rules/custom-1');
      expect(request.request.method).toBe('PATCH');
      expect(request.request.body).toEqual({
        title: 'Podlej kwiaty',
        body: 'I zraszacz',
        target: 'day-plan',
        rhythm: { type: 'weekdays', weekdays: [5] },
        time: '10:00',
        enabled: true,
      });
      request.flush(CUSTOM_RULE);
    });

    it('previews the push with its text and the screen a tap opens', async () => {
      const fixture = await render(CUSTOM_RULE);

      const preview = el(fixture, 'reminder-preview')?.textContent ?? '';
      expect(preview).toContain('Podlej kwiaty');
      expect(preview).toContain('Dotknięcie otwiera: Plan dnia');
    });
  });

  describe('Plan dnia kinds', () => {
    it('creates a Poranny przegląd at 07:00 daily by default, with only its timing', async () => {
      const fixture = await render(null, [], 'morning-review');

      expect(el(fixture, 'reminder-routine')).toBeNull();
      expect(el(fixture, 'reminder-title')).toBeNull();
      submit(fixture);

      const request = httpMock.expectOne('/api/notifications/rules');
      expect(request.request.body).toEqual({
        kind: 'morning-review',
        rhythm: { type: 'daily' },
        time: '07:00',
        enabled: true,
      });
      request.flush({ id: 'morning-1', ...request.request.body });
    });

    it('starts a new Wieczorne planowanie at 21:00', async () => {
      const fixture = await render(null, [], 'evening-planning');

      expect(el(fixture, 'reminder-schedule')?.textContent).toContain('21:00');
    });

    it('edits only the timing of a Plan dnia rule', async () => {
      const fixture = await render({
        id: 'evening-1',
        kind: 'evening-planning',
        rhythm: { type: 'weekdays', weekdays: [5, 6] },
        time: '20:30',
        enabled: false,
      });
      submit(fixture);

      const request = httpMock.expectOne('/api/notifications/rules/evening-1');
      expect(request.request.method).toBe('PATCH');
      expect(request.request.body).toEqual({
        rhythm: { type: 'weekdays', weekdays: [5, 6] },
        time: '20:30',
        enabled: false,
      });
      request.flush({});
    });

    it("previews a sample Poranny przegląd of today's Zadania", async () => {
      const fixture = await render(null, [], 'morning-review');

      const preview = el(fixture, 'reminder-preview')?.textContent ?? '';
      expect(preview).toContain('Dziś: 3 zadania');
      expect(preview).toContain('Zakupy');
      expect(preview).toContain('Dotknięcie otwiera: Plan dnia na dziś');
      expect(el(fixture, 'reminder-preview-sample')?.textContent).toContain(
        'nie ma nic do zrobienia',
      );
    });

    it('previews a sample Wieczorne planowanie with Nadrobienie', async () => {
      const fixture = await render(null, [], 'evening-planning');

      const preview = el(fixture, 'reminder-preview')?.textContent ?? '';
      expect(preview).toContain('Ułóż plan na jutro');
      expect(preview).toContain('2 zadania do nadrobienia');
      expect(preview).toContain('Dotknięcie otwiera: Wieczorne planowanie');
      expect(el(fixture, 'reminder-preview-sample')?.textContent).toContain(
        'Ułożony',
      );
    });
  });
});
