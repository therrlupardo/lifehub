import {
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
  ViewEncapsulation,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { form, FormField } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import {
  calendarTarget,
  creatableGoalYears,
  daysInCalendarYear,
  goalYearOf,
  isTrainingType,
  TRAINING_TYPES,
  type Comparator,
  type CreateGoalRequest,
  type GoalShape,
  type GoalSourceKey,
  type GoalView,
  type TrainingType,
  type UpdateGoalRequest,
} from '@lifehub/domain';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { map } from 'rxjs';
import {
  ClimbingService,
  Discipline,
  Grade,
  GradeScale,
} from '../../climbing/climbing.service';
import { GOAL_SOURCE_LABELS, goalEditabilityNote } from '../goal-labels';
import { GoalsService } from '../goals.service';
import { apiErrorMessage } from '../../shared/api-error/api-error-message';
import { BackLink } from '../../shared/back-link/back-link';
import { TRAINING_TYPE_LABEL } from '../../training/routine-summary';

// region model

/** Discipline filter of a climbing source; `ANY` stores no filter at all. */
type DisciplineFilter = Discipline | 'ANY';

/** Training type of an attendance goal; `ANY` stores no type — every training counts. */
type TrainingTypeFilter = TrainingType | 'ANY';

type FormStep = 1 | 2 | 3;

/**
 * The whole goal definition as one signal-form model. Every source's filters
 * live side by side, so switching the source back and forth keeps what was
 * picked; only the active source's fields reach the request.
 */
interface GoalFormModel {
  sourceKey: GoalSourceKey | null;
  discipline: DisciplineFilter;
  /** Scale the optional minimum grade is picked from (ascents). */
  minGradeScaleId: string | null;
  minGradeId: string | null;
  /** Scale of a max-grade goal; its target is a grade rank on this scale. */
  scaleId: string | null;
  /** Training type an attendance goal measures (`ANY` = every type). */
  trainingType: TrainingTypeFilter;
  /** Attendance target in percent (1–100) — stored as `targetFactor`. */
  attendancePercent: number | null;
  /** Free choice for the manual source only — climbing sources derive it. */
  shape: GoalShape;
  comparator: Comparator;
  name: string;
  year: number;
  targetValue: number | null;
}

/** One pickable contribution source in step 1. */
interface SourceOption {
  key: GoalSourceKey;
  label: string;
  hint: string;
  icon: string;
}

const SOURCE_OPTIONS: readonly SourceOption[] = [
  {
    key: 'climbing.sessions',
    label: GOAL_SOURCE_LABELS['climbing.sessions'],
    hint: 'Liczba sesji wspinaczkowych w roku',
    icon: 'pi pi-calendar',
  },
  {
    key: 'climbing.ascents',
    label: GOAL_SOURCE_LABELS['climbing.ascents'],
    hint: 'Liczba przejść, opcjonalnie od wybranego stopnia',
    icon: 'pi pi-chart-bar',
  },
  {
    key: 'climbing.maxGrade',
    label: GOAL_SOURCE_LABELS['climbing.maxGrade'],
    hint: 'Najtrudniejszy przechodzony stopień w wybranej skali',
    icon: 'pi pi-angle-double-up',
  },
  {
    key: 'training.qualifiedDays',
    label: GOAL_SOURCE_LABELS['training.qualifiedDays'],
    hint: 'Odsetek dni z pełnym treningiem, np. 95% rozciągania',
    icon: 'pi pi-percentage',
  },
  {
    key: 'manual',
    label: GOAL_SOURCE_LABELS.manual,
    hint: 'Dowolna wartość dopisywana ręcznie',
    icon: 'pi pi-pencil',
  },
];

const FALLBACK_SAVE_ERROR = 'Nie udało się zapisać celu. Spróbuj ponownie.';

/** The attendance a new goal suggests — 95% leaves ~18 days off a year (ticket 003). */
const DEFAULT_ATTENDANCE_PERCENT = 95;

const ATTENDANCE_SOURCE: GoalSourceKey = 'training.qualifiedDays';

/** Shallow equality of two goal `params` objects (flat values only). */
function sameParams(
  left: Record<string, unknown>,
  right: Record<string, unknown>,
): boolean {
  const leftKeys = Object.keys(left);
  return (
    leftKeys.length === Object.keys(right).length &&
    leftKeys.every((key) => left[key] === right[key])
  );
}

function readString(params: Record<string, unknown>, key: string) {
  const value = params[key];
  return typeof value === 'string' ? value : null;
}

function sortedGrades(scale: GradeScale | undefined): Grade[] {
  return [...(scale?.grades ?? [])].sort((a, b) => a.rank - b.rank);
}

// endregion

/**
 * Create / edit an annual goal (#46) — one component, the mode comes from the
 * route (`goals/new` vs `goals/:id/edit`). Three steps: (1) what is counted —
 * the contribution source, (2) that source's filters, (3) name, year and
 * target. Shape and comparator are derived for the climbing and training
 * sources and only picked freely for manual entries. The target is FIXED,
 * except for attendance (`training.qualifiedDays`): a percentage of all the
 * days of the goal year, stored as a CALENDAR `targetFactor` (ticket 003). In edit mode
 * the source and year are the goal's identity, so they show but never change,
 * and a goal past its year (`GRACE`/`FROZEN`) is not editable at all. Saving
 * PATCHes only what changed; API errors are shown inline.
 */
@Component({
  selector: 'lh-goal-form',
  imports: [
    FormField,
    BackLink,
    ButtonModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    SelectButtonModule,
  ],
  templateUrl: './goal-form.html',
  styleUrl: './goal-form.scss',
  // None so BEM class names (all `lh-goal-form*`) reach PrimeNG internals.
  encapsulation: ViewEncapsulation.None,
})
export class GoalForm {
  private readonly goalsService = inject(GoalsService);
  private readonly climbing = inject(ClimbingService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  private readonly now = new Date();
  /** Id of the goal the model was last filled from (edit mode). */
  private populatedFor: string | null = null;
  /** Minimum grade of the loaded goal whose scale is still to be picked. */
  private readonly unresolvedMinGradeId = signal<string | null>(null);

  // region route & loading
  private readonly paramMap = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  /** Edited goal id; `null` when creating. */
  protected readonly goalId = computed(() => this.paramMap().get('id'));
  protected readonly isEdit = computed(() => this.goalId() !== null);

  /** The edited goal (idle when creating). */
  protected readonly goal = rxResource<
    GoalView | undefined,
    string | undefined
  >({
    params: () => this.goalId() ?? undefined,
    stream: ({ params }) => this.goalsService.get(params),
  });

  /** Grade scales for the ascents filter and max-grade goals. */
  protected readonly scales = rxResource<GradeScale[], unknown>({
    stream: () => this.climbing.listScales(),
    defaultValue: [],
  });

  /** The edited goal once loaded, or `null` (create mode, loading, error). */
  protected readonly loadedGoal = computed(() =>
    this.goal.hasValue() ? (this.goal.value() ?? null) : null,
  );

  /** Edit mode on a goal whose definition is already locked. */
  protected readonly locked = computed(() => {
    const goal = this.loadedGoal();
    return goal !== null && goal.editability !== 'OPEN';
  });

  protected readonly lockNote = computed(() => {
    const goal = this.loadedGoal();
    return goal ? goalEditabilityNote(goal.editability, goal.year) : null;
  });
  // endregion

  // region form state
  protected readonly yearOptions = creatableGoalYears(this.now).map((year) => ({
    label: String(year),
    value: year,
  }));

  protected readonly model = signal<GoalFormModel>({
    sourceKey: null,
    discipline: 'ANY',
    minGradeScaleId: null,
    minGradeId: null,
    scaleId: null,
    trainingType: 'ANY',
    attendancePercent: DEFAULT_ATTENDANCE_PERCENT,
    shape: 'CUMULATIVE',
    comparator: 'GTE',
    name: '',
    year: this.initialYear(),
    targetValue: null,
  });

  /** Signal form over the model; validity is derived per step below. */
  protected readonly goalForm = form(this.model);

  protected readonly steps: readonly { step: FormStep; label: string }[] = [
    { step: 1, label: 'Co liczymy' },
    { step: 2, label: 'Filtry' },
    { step: 3, label: 'Cel' },
  ];
  protected readonly step = signal<FormStep>(1);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);
  // endregion

  // region options
  protected readonly sourceOptions = SOURCE_OPTIONS;
  protected readonly disciplineOptions = [
    { label: 'Obie', value: 'ANY' as DisciplineFilter },
    { label: 'Boulder', value: 'BOULDER' as DisciplineFilter },
    { label: 'Lina', value: 'ROPE' as DisciplineFilter },
  ];
  protected readonly trainingTypeOptions: {
    label: string;
    value: TrainingTypeFilter;
  }[] = [
    { label: 'Dowolny trening', value: 'ANY' },
    ...TRAINING_TYPES.map((type) => ({
      label: TRAINING_TYPE_LABEL[type],
      value: type,
    })),
  ];
  protected readonly shapeOptions = [
    { label: 'Suma w roku', value: 'CUMULATIVE' as GoalShape },
    { label: 'Najlepszy wynik', value: 'THRESHOLD' as GoalShape },
  ];
  protected readonly comparatorOptions = [
    { label: 'co najmniej', value: 'GTE' as Comparator },
    { label: 'co najwyżej', value: 'LTE' as Comparator },
  ];

  /** Scales fitting the ascents discipline filter (unhinted scales always fit). */
  protected readonly minGradeScales = computed(() => {
    const { discipline } = this.model();
    return this.scales
      .value()
      .filter(
        (scale) =>
          discipline === 'ANY' ||
          scale.discipline === null ||
          scale.discipline === discipline,
      );
  });

  /** Grades of the picked minimum-grade scale, while it fits the discipline. */
  protected readonly minGradeOptions = computed(() => {
    const scaleId = this.model().minGradeScaleId;
    return sortedGrades(
      this.minGradeScales().find((scale) => scale.id === scaleId),
    );
  });

  /** Grades of the max-grade scale — the target picker's options. */
  protected readonly targetGradeOptions = computed(() =>
    sortedGrades(this.scaleById(this.model().scaleId)),
  );

  protected readonly sourceKey = computed(() => this.model().sourceKey);
  protected readonly sourceLabel = computed(() => {
    const key = this.sourceKey();
    return key ? GOAL_SOURCE_LABELS[key] : '';
  });

  protected readonly namePlaceholder = computed(() => {
    const label = this.sourceLabel();
    return label ? `np. ${label} ${this.model().year}` : 'np. Sesje 2026';
  });
  // endregion

  // region derived definition
  /** Shape + comparator: fixed by a climbing source, free for manual entries. */
  private readonly shapeAndComparator = computed(
    (): { shape: GoalShape; comparator: Comparator } => {
      const model = this.model();
      switch (model.sourceKey) {
        case 'climbing.sessions':
        case 'climbing.ascents':
        case 'training.qualifiedDays':
          return { shape: 'CUMULATIVE', comparator: 'GTE' };
        case 'climbing.maxGrade':
          return { shape: 'THRESHOLD', comparator: 'GTE' };
        case 'manual':
        case null:
          return { shape: model.shape, comparator: model.comparator };
      }
    },
  );

  /** The active source's filters, as stored in `params`. */
  private readonly params = computed((): Record<string, unknown> => {
    const model = this.model();
    const discipline =
      model.discipline === 'ANY' ? {} : { discipline: model.discipline };
    switch (model.sourceKey) {
      case 'climbing.sessions':
        return discipline;
      case 'climbing.ascents': {
        const minGradeValid = this.minGradeOptions().some(
          (grade) => grade.id === model.minGradeId,
        );
        return minGradeValid
          ? { ...discipline, minGradeId: model.minGradeId }
          : discipline;
      }
      case 'climbing.maxGrade':
        return model.scaleId ? { scaleId: model.scaleId } : {};
      case 'training.qualifiedDays':
        return model.trainingType === 'ANY' ? {} : { type: model.trainingType };
      case 'manual':
      case null:
        return {};
    }
  });

  protected readonly sourceValid = computed(() => this.sourceKey() !== null);

  protected readonly filtersValid = computed(
    () =>
      this.sourceValid() &&
      (this.sourceKey() !== 'climbing.maxGrade' ||
        this.scaleById(this.model().scaleId) !== undefined),
  );

  /** Attendance target as a share in (0, 1], or `null` while invalid. */
  private readonly attendanceFactor = computed(() => {
    const percent = this.model().attendancePercent;
    if (percent === null || !Number.isFinite(percent)) return null;
    return percent > 0 && percent <= 100 ? percent / 100 : null;
  });

  /** "95% z 365 dni roku 2026 to 347 dni.", or `null` while the percentage is invalid. */
  protected readonly attendanceTargetHint = computed(() => {
    const factor = this.attendanceFactor();
    if (factor === null) return null;
    const { attendancePercent, year } = this.model();
    const days = daysInCalendarYear(year);
    return `${attendancePercent}% z ${days} dni roku ${year} to ${calendarTarget(factor, days)} dni.`;
  });

  protected readonly targetValid = computed(() => {
    const { targetValue, sourceKey } = this.model();
    if (sourceKey === ATTENDANCE_SOURCE)
      return this.attendanceFactor() !== null;
    if (targetValue === null || !Number.isFinite(targetValue)) return false;
    if (sourceKey === 'climbing.maxGrade') {
      return this.targetGradeOptions().some(
        (grade) => grade.rank === targetValue,
      );
    }
    // "At most 0" is a meaningful manual goal; every other target counts up.
    const allowsZero =
      sourceKey === 'manual' && this.shapeAndComparator().comparator === 'LTE';
    return allowsZero ? targetValue >= 0 : targetValue > 0;
  });

  protected readonly detailsValid = computed(
    () => this.model().name.trim() !== '' && this.targetValid(),
  );

  protected readonly canSave = computed(
    () =>
      this.filtersValid() &&
      this.detailsValid() &&
      !this.locked() &&
      !this.saving() &&
      (!this.isEdit() || this.loadedGoal() !== null),
  );
  // endregion

  constructor() {
    // Fill the model from the edited goal once it arrives.
    effect(() => {
      const goal = this.loadedGoal();
      if (!goal || goal.id === this.populatedFor) return;
      this.populatedFor = goal.id;
      untracked(() => this.populate(goal));
    });

    // An edited ascents goal stores only its minimum grade; pick that grade's
    // scale once the scales are known so the two-level picker shows it. Runs
    // once per loaded goal, so clearing the scale afterwards sticks.
    effect(() => {
      const scales = this.scales.value();
      const minGradeId = this.unresolvedMinGradeId();
      if (!minGradeId || scales.length === 0) return;
      this.unresolvedMinGradeId.set(null);
      const scale = scales.find((candidate) =>
        candidate.grades.some((grade) => grade.id === minGradeId),
      );
      if (!scale) {
        console.warn(
          `GoalForm: minimum grade ${minGradeId} is on no known scale`,
        );
        return;
      }
      untracked(() =>
        this.model.update((model) => ({
          ...model,
          minGradeScaleId: scale.id,
        })),
      );
    });
  }

  // region steps
  protected stepEnabled(step: FormStep): boolean {
    switch (step) {
      case 1:
        return true;
      case 2:
        return this.sourceValid();
      case 3:
        return this.filtersValid();
    }
  }

  /** Whether "Dalej" may leave the current step. */
  protected nextEnabled(): boolean {
    const step = this.step();
    return step < 3 && this.stepEnabled((step + 1) as FormStep);
  }

  protected goTo(step: FormStep): void {
    if (this.stepEnabled(step)) this.step.set(step);
  }

  protected next(): void {
    if (this.nextEnabled()) this.step.update((step) => (step + 1) as FormStep);
  }

  protected back(): void {
    this.step.update((step) => (step > 1 ? ((step - 1) as FormStep) : step));
  }

  protected pickSource(key: GoalSourceKey): void {
    if (this.isEdit()) return;
    this.model.update((model) => {
      // A grade rank and a count are different units: drop the target when
      // switching between a max-grade goal and anything else.
      const gradeTarget = (source: GoalSourceKey | null) =>
        source === 'climbing.maxGrade';
      const keepTarget = gradeTarget(model.sourceKey) === gradeTarget(key);
      return {
        ...model,
        sourceKey: key,
        targetValue: keepTarget ? model.targetValue : null,
      };
    });
  }
  // endregion

  // region save
  protected save(): void {
    if (!this.canSave()) return;
    this.saving.set(true);
    this.saveError.set(null);
    const goal = this.loadedGoal();
    if (goal) {
      this.update(goal);
    } else {
      this.create();
    }
  }

  private create(): void {
    const model = this.model();
    const sourceKey = model.sourceKey;
    const target = this.target();
    if (sourceKey === null || target === null) return;
    const request: CreateGoalRequest = {
      name: model.name.trim(),
      year: model.year,
      sourceKey,
      params: this.params(),
      ...this.shapeAndComparator(),
      ...target,
    };
    this.goalsService
      .create(request)
      .pipe(map(({ id }) => id))
      .subscribe({
        next: (id) => this.finish(id, 'Cel został dodany'),
        error: (error: unknown) => this.fail(error),
      });
  }

  /** The target part of a create request, or `null` while it is invalid. */
  private target(): Pick<
    CreateGoalRequest,
    'targetKind' | 'targetValue' | 'targetFactor'
  > | null {
    const model = this.model();
    if (model.sourceKey === ATTENDANCE_SOURCE) {
      const targetFactor = this.attendanceFactor();
      return targetFactor === null
        ? null
        : { targetKind: 'CALENDAR', targetFactor };
    }
    return model.targetValue === null
      ? null
      : { targetKind: 'FIXED', targetValue: model.targetValue };
  }

  /** PATCH only the fields that differ from the loaded goal. */
  private update(goal: GoalView): void {
    const request = this.changes(goal);
    if (Object.keys(request).length === 0) {
      void this.router.navigate(['/goals', goal.id]);
      return;
    }
    this.goalsService.update(goal.id, request).subscribe({
      next: () => this.finish(goal.id, 'Zmiany zostały zapisane'),
      error: (error: unknown) => this.fail(error),
    });
  }

  private changes(goal: GoalView): UpdateGoalRequest {
    const model = this.model();
    const { shape, comparator } = this.shapeAndComparator();
    const params = this.params();
    const name = model.name.trim();
    const request: UpdateGoalRequest = {};
    if (name !== goal.name) request.name = name;
    if (!sameParams(params, goal.params)) request.params = params;
    if (shape !== goal.shape) request.shape = shape;
    if (comparator !== goal.comparator) request.comparator = comparator;
    switch (goal.targetKind) {
      case 'CALENDAR': {
        const targetFactor = this.attendanceFactor();
        if (targetFactor !== null && targetFactor !== goal.targetFactor) {
          request.targetFactor = targetFactor;
        }
        break;
      }
      case 'FIXED':
        if (
          model.targetValue !== null &&
          model.targetValue !== goal.targetValue
        ) {
          request.targetValue = model.targetValue;
        }
        break;
    }
    return request;
  }

  private finish(id: string, detail: string): void {
    this.messages.add({
      severity: 'success',
      summary: 'Zapisano',
      detail,
      life: 3000,
    });
    void this.router.navigate(['/goals', id]);
  }

  private fail(error: unknown): void {
    console.warn('GoalForm: saving the goal failed', error);
    this.saving.set(false);
    this.saveError.set(apiErrorMessage(error, FALLBACK_SAVE_ERROR));
  }
  // endregion

  // region helpers
  /** `?year=` from the list if a goal may be created for it, else this year. */
  private initialYear(): number {
    const requested = Number(this.route.snapshot.queryParamMap.get('year'));
    return creatableGoalYears(this.now).includes(requested)
      ? requested
      : goalYearOf(this.now);
  }

  private scaleById(id: string | null): GradeScale | undefined {
    return id === null
      ? undefined
      : this.scales.value().find((scale) => scale.id === id);
  }

  private populate(goal: GoalView): void {
    const discipline = readString(goal.params, 'discipline');
    const trainingType = goal.params['type'];
    this.unresolvedMinGradeId.set(readString(goal.params, 'minGradeId'));
    this.model.set({
      sourceKey: goal.sourceKey,
      discipline:
        discipline === 'BOULDER' || discipline === 'ROPE' ? discipline : 'ANY',
      minGradeScaleId: null,
      minGradeId: readString(goal.params, 'minGradeId'),
      scaleId: readString(goal.params, 'scaleId'),
      trainingType: isTrainingType(trainingType) ? trainingType : 'ANY',
      attendancePercent:
        goal.targetFactor === null
          ? DEFAULT_ATTENDANCE_PERCENT
          : Math.round(goal.targetFactor * 1000) / 10,
      shape: goal.shape,
      comparator: goal.comparator,
      name: goal.name,
      year: goal.year,
      targetValue: goal.targetValue,
    });
  }
  // endregion
}
