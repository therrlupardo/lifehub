import {
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  calendarDaysInRange,
  isValidRhythm,
  polishCalendarDay,
  shiftCalendarDay,
  TASK_TITLE_MAX_LENGTH,
  type DaySummaryView,
  type Rhythm,
  type TaskStatus,
  type TaskView,
} from '@lifehub/domain';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmPopup } from 'primeng/confirmpopup';
import { InputTextModule } from 'primeng/inputtext';
import { map } from 'rxjs';
import { BackLink } from '../../shared/back-link/back-link';
import { RhythmEditor } from '../../shared/rhythm-editor/rhythm-editor';
import { RhythmLabelPipe } from '../../shared/rhythm-label/rhythm-label.pipe';
import { DayAxis } from '../day-axis/day-axis';
import { dayHeadingLabel } from '../day-plan-calendar';
import { DayPlanReminders } from '../day-plan-reminders/day-plan-reminders';
import { DayPlanEditor } from '../day-plan-editor';
import { DayPlanService } from '../day-plan.service';
import { dayProgress } from '../day-plan-tasks';
import { EveningPlanningBanner } from '../evening-planning-banner/evening-planning-banner';
import { TaskRow, type TaskRowPermissions } from '../task-row/task-row';

/** Days on the axis at once; the arrows move by as many. */
const AXIS_LENGTH = 14;
/** Days after the selected one when the axis is (re)centred on it. */
const AXIS_DAYS_AHEAD = 4;

/** One status group of the plan, in display order. */
interface TaskGroup {
  status: TaskStatus;
  title: string;
  tasks: TaskView[];
}

const GROUP_TITLES: readonly { status: TaskStatus; title: string }[] = [
  { status: 'todo', title: 'Do zrobienia' },
  { status: 'done', title: 'Zrobione' },
  { status: 'skipped', title: 'Pominięte' },
];

/**
 * The Plan dnia screen (#122, prototype #106 variant D) at `/day-plan` (today)
 * and `/day-plan/:date`: the day axis on top, then the day's Zadania grouped
 * into Do zrobienia / Zrobione / Pominięte. Today's Zadania tick, skip, take a
 * note or go away, and new one-offs are added under Do zrobienia; tomorrow
 * and later can be prepared the same way (no skipping ahead); "Powtarzaj…"
 * makes the new one a Zadanie cykliczne with a Rytm instead (#124). Past days are
 * read-only (decision #106). Settings at the bottom lead to the Zadania
 * cykliczne (#124) and hold the Plan dnia reminders (#126).
 */
@Component({
  selector: 'lh-day-plan-screen',
  imports: [
    BackLink,
    ButtonModule,
    ConfirmPopup,
    DayAxis,
    DayPlanReminders,
    EveningPlanningBanner,
    InputTextModule,
    RhythmEditor,
    RhythmLabelPipe,
    RouterLink,
    TaskRow,
  ],
  providers: [ConfirmationService],
  templateUrl: './day-plan-screen.html',
  styleUrl: './day-plan-screen.scss',
  encapsulation: ViewEncapsulation.None,
})
export class DayPlanScreen {
  private readonly api = inject(DayPlanService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly route = inject(ActivatedRoute);

  // region selected day

  protected readonly today = polishCalendarDay(new Date());
  protected readonly tomorrow = shiftCalendarDay(this.today, 1);

  /** `/day-plan/:date` — the route only matches a valid calendar day. */
  private readonly dateParam = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('date'))),
    { initialValue: this.route.snapshot.paramMap.get('date') },
  );

  protected readonly selectedDay = computed(
    () => this.dateParam() ?? this.today,
  );
  protected readonly isPast = computed(() => this.selectedDay() < this.today);
  protected readonly heading = computed(() =>
    dayHeadingLabel(this.selectedDay()),
  );

  protected readonly permissions = computed<TaskRowPermissions>(() => {
    const day = this.selectedDay();
    return {
      tick: day >= this.today,
      skip: day === this.today,
      edit: day >= this.today,
    };
  });

  // endregion

  // region plan

  protected readonly plan = rxResource({
    params: () => this.selectedDay(),
    stream: ({ params: day }) => this.api.day(day),
  });

  protected readonly editor = new DayPlanEditor(this.plan);

  protected readonly tasks = computed<TaskView[]>(() =>
    this.plan.hasValue() ? this.plan.value().tasks : [],
  );

  /** What a past day without Zadania says; `null` when there is a list to show. */
  protected readonly emptyNote = computed(() => {
    if (!this.plan.hasValue() || !this.isPast() || this.tasks().length > 0) {
      return null;
    }
    return this.plan.value().exists
      ? 'Tego dnia nie było zadań.'
      : 'Tego dnia nie było planu.';
  });

  protected readonly planned = computed(
    () => this.plan.hasValue() && this.plan.value().plannedAt !== null,
  );

  protected readonly groups = computed<TaskGroup[]>(() =>
    GROUP_TITLES.map(({ status, title }) => ({
      status,
      title,
      tasks: this.tasks().filter((task) => task.status === status),
    })),
  );

  // endregion

  // region add form

  protected readonly titleMaxLength = TASK_TITLE_MAX_LENGTH;
  protected readonly newTitle = signal('');
  /** "Powtarzaj…" is on: the add form creates a Zadanie cykliczne. */
  protected readonly repeat = signal(false);
  protected readonly newRhythm = signal<Rhythm>({ type: 'daily' });
  /** Title of the Zadanie cykliczne just added — confirmed under the form. */
  protected readonly addedRecurring = signal<string | null>(null);

  protected readonly rhythmIsValid = computed(() =>
    isValidRhythm(this.newRhythm()),
  );
  protected readonly canAdd = computed(
    () =>
      this.newTitle().trim() !== '' && (!this.repeat() || this.rhythmIsValid()),
  );

  protected toggleRepeat(): void {
    this.repeat.update((repeat) => !repeat);
  }

  protected addTask(): void {
    if (!this.canAdd()) return;
    const title = this.newTitle().trim();
    this.addedRecurring.set(null);
    if (!this.repeat()) {
      this.editor.add(title, () => this.newTitle.set(''));
      return;
    }
    this.editor.addRecurring(title, this.newRhythm(), () => {
      this.newTitle.set('');
      this.repeat.set(false);
      this.newRhythm.set({ type: 'daily' });
      this.addedRecurring.set(title);
      // Other days of the axis count the new template's occurrences too.
      this.summaries.reload();
    });
  }

  // endregion

  // region task actions

  protected saveNote(task: TaskView, note: string, row: TaskRow): void {
    this.editor.saveNote(task, note, () => row.collapse());
  }

  protected toggleSkip(task: TaskView): void {
    this.editor.setStatus(task, task.status === 'skipped' ? 'todo' : 'skipped');
  }

  protected confirmRemove(event: Event, task: TaskView): void {
    this.confirmation.confirm({
      target: event.currentTarget as EventTarget,
      message: 'Usunąć to zadanie z planu?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Usuń',
      rejectLabel: 'Anuluj',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', text: true },
      accept: () => this.editor.remove(task),
    });
  }

  // endregion

  // region day axis

  /** Last day of the visible stretch; re-centred when the selected day leaves it. */
  private readonly axisEnd = linkedSignal<string, string>({
    source: this.selectedDay,
    computation: (selected, previous) =>
      previous &&
      selected <= previous.value &&
      selected > shiftCalendarDay(previous.value, -AXIS_LENGTH)
        ? previous.value
        : shiftCalendarDay(selected, AXIS_DAYS_AHEAD),
  });

  private readonly axisRange = computed(() => ({
    from: shiftCalendarDay(this.axisEnd(), 1 - AXIS_LENGTH),
    to: this.axisEnd(),
  }));

  private readonly summaries = rxResource({
    params: () => this.axisRange(),
    stream: ({ params: { from, to } }) => this.api.days(from, to),
  });

  /**
   * Every day of the stretch — blank while the summaries load, so the axis
   * never jumps — with the open day's counts taken live from its plan.
   */
  protected readonly axisDays = computed<DaySummaryView[]>(() => {
    const { from, to } = this.axisRange();
    const loaded = new Map(
      (this.summaries.hasValue() ? this.summaries.value() : []).map(
        (summary) => [summary.date, summary],
      ),
    );
    const selected = this.selectedDay();
    const plan = this.plan.hasValue() ? this.plan.value() : null;
    return calendarDaysInRange(from, to).map((date) => {
      if (plan && date === selected) {
        const { done, total } = dayProgress(plan.tasks);
        return {
          date,
          exists: plan.exists,
          planned: plan.plannedAt !== null,
          taskCount: total,
          doneCount: done,
        };
      }
      return (
        loaded.get(date) ?? {
          date,
          exists: false,
          planned: false,
          taskCount: 0,
          doneCount: 0,
        }
      );
    });
  });

  protected showEarlierDays(): void {
    this.axisEnd.update((end) => shiftCalendarDay(end, -AXIS_LENGTH));
  }

  protected showLaterDays(): void {
    this.axisEnd.update((end) => shiftCalendarDay(end, AXIS_LENGTH));
  }

  // endregion
}
