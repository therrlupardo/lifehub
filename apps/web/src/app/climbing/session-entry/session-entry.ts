import { httpResource } from '@angular/common/http';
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
import { FormsModule } from '@angular/forms';
import { form, FormField } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmPopup } from 'primeng/confirmpopup';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TextareaModule } from 'primeng/textarea';
import {
  ClimbingService,
  CreateSessionRequest,
  Discipline,
  GradeScale,
  SessionBlockInput,
  SessionDetail,
  SessionEntryInput,
} from '../climbing.service';
import {
  CompetitionConfig,
  entryToLevel,
  levelToEntry,
  summarize,
} from '../competition/competition-ladder';
import { Icon } from '../../shared/icon/icon';
import { CompetitionMap } from '../competition/competition-map';
import { CompetitionStep } from '../competition/competition-step';
import { BackLink } from '../../shared/back-link/back-link';

/** Sentinel key for the ungraded "Specjalne" bucket in the counts map. */
const SPECIAL = '__special__';

const LAST_DISCIPLINE = 'lh.climbing.lastDiscipline';
/** Pre-#67 single remembered scale; still read as a fallback when seeding. */
const LAST_SCALE = 'lh.climbing.lastScaleId';
/** Remembered scale per discipline; a combined training keeps its own pair. */
const lastScaleKey = (d: Discipline, combo = false): string =>
  `${LAST_SCALE}.${combo ? 'COMBO.' : ''}${d}`;

/** Block order: boulder first, then rope (#67). */
const DISCIPLINES: readonly Discipline[] = ['BOULDER', 'ROPE'];
const DISCIPLINE_LABEL: Record<Discipline, string> = {
  BOULDER: 'Boulder',
  ROPE: 'Lina',
};

/** Scale preselected for a discipline when nothing was remembered yet. */
const DEFAULT_SCALE_NAME: Partial<Record<Discipline, string>> = {
  BOULDER: 'Delta',
};
/** Default pair for a combined boulder + rope training. */
const COMBO_DEFAULT_SCALE_NAME: Record<Discipline, string> = {
  BOULDER: 'Delta',
  ROPE: 'French',
};

/** Step-1 discipline pick — one discipline, or a combined training (#67). */
type DisciplineChoice = Discipline | 'COMBO';

/**
 * The whole session as one signal-form model. Scale and counts are kept per
 * discipline, so switching between Boulder / Lina / Boulder + lina never loses
 * what was entered for the other one.
 */
interface SessionModel {
  date: Date;
  discipline: DisciplineChoice;
  scaleIds: Record<Discipline, string | null>;
  counts: Record<Discipline, Record<string, number>>;
  hours: number | null;
  minutes: number | null;
  seconds: number | null;
  kcal: number | null;
  notes: string;
}

/**
 * Returns the picked day carrying a real time-of-day. The datepicker (dataType
 * "date") yields a Date at local midnight; the session is entered after
 * training, so a zeroed clock is replaced with the time of `clock` — "now" for
 * a new session, the original time for an edited one (#94). The time is never
 * zeroed (dates convention). A pick that still holds a time is left untouched.
 */
function toEventDate(picked: Date, clock = new Date()): Date {
  const zeroed =
    picked.getHours() === 0 &&
    picked.getMinutes() === 0 &&
    picked.getSeconds() === 0 &&
    picked.getMilliseconds() === 0;
  if (!zeroed) return picked;
  return new Date(
    picked.getFullYear(),
    picked.getMonth(),
    picked.getDate(),
    clock.getHours(),
    clock.getMinutes(),
    clock.getSeconds(),
  );
}

/** A rendered histogram bar for the step-3 summary. */
interface HistogramBar {
  label: string;
  count: number;
  percent: number;
}

/** One discipline block of the session, as steps 2 and 3 render it. */
interface BlockView {
  discipline: Discipline;
  label: string;
  scale: GradeScale | undefined;
  total: number;
  /** Hardest graded rung with ascents ("Szczyt sesji"); null when none. */
  peak: string | null;
  histogram: HistogramBar[];
}

function initialDiscipline(): DisciplineChoice {
  const last = localStorage.getItem(LAST_DISCIPLINE);
  return last === 'ROPE' || last === 'COMBO' ? last : 'BOULDER';
}

/**
 * The scale to preselect for a discipline. A single discipline uses the one
 * last used for it, else the pre-#67 remembered scale if it fits, else its
 * default (Delta for boulder). A combined training uses the pair remembered
 * from the last combined training, else Delta + French. Both then fall back to
 * the first scale hinted for the discipline, else the first scale at all.
 */
function seedScale(list: GradeScale[], d: Discipline, combo: boolean): string {
  const fits = (s: GradeScale) => s.discipline === null || s.discipline === d;
  const byId = (id: string | null) => list.find((s) => s.id === id);
  const byName = (name: string | undefined) =>
    list.find((s) => s.name === name)?.id;
  const legacy = byId(localStorage.getItem(LAST_SCALE));
  const preferred = combo
    ? (byId(localStorage.getItem(lastScaleKey(d, true)))?.id ??
      byName(COMBO_DEFAULT_SCALE_NAME[d]))
    : (byId(localStorage.getItem(lastScaleKey(d)))?.id ??
      (legacy && fits(legacy) ? legacy.id : undefined) ??
      byName(DEFAULT_SCALE_NAME[d]));
  return preferred ?? list.find((s) => s.discipline === d)?.id ?? list[0].id;
}

/**
 * Three-step climbing-session entry (ticket 011): (1) when/discipline/scale,
 * (2) per-grade −/+ steppers plus the "Specjalne" bucket, (3) metadata and a
 * histogram summary. A combined training (#67) shows one block per discipline
 * in steps 2–3 (boulder first), each on its own scale; time, kcal and the note
 * stay shared. The whole session is one Angular signal form bound to
 * PrimeNG inputs; scales load through an httpResource. The entry is created
 * AFTER the session — histogram only, no per-ascent timestamps (competitions
 * are a separate flow, #19).
 *
 * `climbing/sessions/:id/edit` opens the same stepper prefilled with a saved
 * session (#94): saving replaces it, and it can be deleted from step 3.
 */
@Component({
  selector: 'lh-session-entry',
  imports: [
    BackLink,
    FormsModule,
    FormField,
    ButtonModule,
    DatePickerModule,
    SelectModule,
    SelectButtonModule,
    InputNumberModule,
    InputTextModule,
    TextareaModule,
    CompetitionStep,
    CompetitionMap,
    ConfirmPopup,
    Icon,
  ],
  providers: [ConfirmationService],
  templateUrl: './session-entry.html',
  styleUrl: './session-entry.scss',
  // None so BEM class names (all `lh-*`-prefixed) can reach the inner elements
  // of PrimeNG inputs (e.g. the time-field width) without `::ng-deep`.
  encapsulation: ViewEncapsulation.None,
})
export class SessionEntry {
  private readonly climbing = inject(ClimbingService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  /** Whether the current scales were seeded for the combined pick; null = not yet. */
  private seededForCombo: boolean | null = null;

  // region edit mode
  private readonly paramMap = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  /** Edited session id (#94); `null` when entering a new session. */
  protected readonly sessionId = computed(() => this.paramMap().get('id'));
  protected readonly isEdit = computed(() => this.sessionId() !== null);

  /** The edited session (idle when entering a new one). */
  protected readonly editedSession = rxResource<
    SessionDetail | undefined,
    string | undefined
  >({
    params: () => this.sessionId() ?? undefined,
    stream: ({ params }) => this.climbing.getSession(params),
  });

  /** The form is usable: always when creating, once loaded when editing. */
  protected readonly ready = computed(
    () => !this.isEdit() || this.editedSession.hasValue(),
  );

  /** Id of the session the model was last filled from. */
  private populatedFor: string | null = null;
  /** Scales of the edited session's blocks — they win over seeded defaults. */
  private readonly editedScaleIds = signal<Partial<Record<Discipline, string>>>(
    {},
  );
  /** Original moment of the edited session; keeps its time on a re-picked day. */
  private editedDate: Date | null = null;
  protected readonly deleting = signal(false);
  // endregion

  protected readonly step = signal<1 | 2 | 3>(1);

  /** Grade scales, loaded reactively (GET fires inside an effect). */
  protected readonly scales = httpResource<GradeScale[]>(
    () => '/api/climbing/scales',
    { defaultValue: [] },
  );

  protected readonly model = signal<SessionModel>({
    date: new Date(),
    discipline: initialDiscipline(),
    scaleIds: { BOULDER: null, ROPE: null },
    counts: { BOULDER: {}, ROPE: {} },
    hours: null,
    minutes: null,
    seconds: null,
    kcal: null,
    notes: '',
  });

  /**
   * Signal form over the model; a real form, not scattered signals. Which
   * scales are required depends on the discipline pick, so `canLeaveStep1`
   * guards them instead of a static `required`.
   */
  protected readonly sessionForm = form(this.model);

  /** Today's local midnight — the datepicker must never allow the future. */
  protected readonly maxDate = new Date();
  protected readonly disciplineOptions = [
    { label: 'Boulder', value: 'BOULDER' as DisciplineChoice },
    { label: 'Lina', value: 'ROPE' as DisciplineChoice },
    { label: 'Boulder + lina', value: 'COMBO' as DisciplineChoice },
  ];
  protected readonly disciplineLabel = DISCIPLINE_LABEL;
  protected readonly specialKey = SPECIAL;

  /**
   * Session mode — separate from `sessionForm`/`model` because it drives
   * structural template branching (which fields exist at all), not a value
   * the signal-form validates. Competition state (`config`, `levels`) lives
   * alongside it for the same reason.
   */
  protected readonly mode = signal<'SCALE' | 'COMP'>('SCALE');
  protected readonly config = signal<CompetitionConfig>({
    zoneCount: 2,
    flashTracked: true,
    positionCount: 20,
  });
  protected readonly levels = signal<number[]>([]);
  protected readonly competitionName = signal('');

  protected readonly modeOptions = [
    { label: 'Trening', value: 'SCALE' as const, icon: null },
    // Same trophy as competition rows in the history list.
    { label: 'Zawody', value: 'COMP' as const, icon: 'climbing/trophy' },
  ];
  protected readonly zoneOptions = [
    { label: '1', value: 1 as const },
    { label: '2', value: 2 as const },
  ];
  protected readonly flashOptions = [
    { label: 'Tak', value: true },
    { label: 'Nie', value: false },
  ];

  protected readonly compCounters = computed(() =>
    summarize(this.levels(), this.config()),
  );
  protected readonly submitting = signal(false);
  protected readonly error = signal(false);

  protected readonly isCombo = computed(
    () => this.model().discipline === 'COMBO',
  );

  /** Disciplines the session covers, in block order (boulder first). */
  protected readonly activeDisciplines = computed<Discipline[]>(() => {
    const d = this.model().discipline;
    return d === 'COMBO' ? [...DISCIPLINES] : [d];
  });

  /** One view per active discipline: its scale, subtotal, peak, histogram. */
  protected readonly blocks = computed<BlockView[]>(() =>
    this.activeDisciplines().map((d) => this.blockView(d)),
  );

  protected readonly totalAscents = computed(() =>
    this.blocks().reduce((sum, b) => sum + b.total, 0),
  );

  constructor() {
    // Seed both disciplines' scales once the list arrives, and re-seed when the
    // pick crosses between a single discipline and the combined training —
    // each has its own defaults (see `seedScale`). An edited session's own
    // scales always win (#94).
    effect(() => {
      const list = this.scales.value();
      const combo = this.isCombo();
      const edited = this.editedScaleIds();
      if (list.length === 0 || combo === this.seededForCombo) return;
      this.seededForCombo = combo;
      this.model.update((m) => ({
        ...m,
        scaleIds: {
          BOULDER: edited.BOULDER ?? seedScale(list, 'BOULDER', combo),
          ROPE: edited.ROPE ?? seedScale(list, 'ROPE', combo),
        },
      }));
    });

    // Fill the form from the edited session once it arrives (#94).
    effect(() => {
      const session = this.editedSession.hasValue()
        ? this.editedSession.value()
        : undefined;
      if (!session || session.id === this.populatedFor) return;
      this.populatedFor = session.id;
      untracked(() => this.populate(session));
    });
  }

  // region edit mode
  /**
   * Maps a saved session onto the form: a histogram's blocks become the
   * discipline pick, scales and per-grade counts; a competition its config,
   * name and ladder levels. Duration splits back into hours and minutes.
   */
  private populate(session: SessionDetail): void {
    this.editedDate = new Date(session.date);
    const duration = session.durationMin;
    const base = {
      date: new Date(session.date),
      hours: duration ? Math.floor(duration / 60) : null,
      minutes: duration ? duration % 60 : null,
      seconds: null,
      kcal: session.kcal,
      notes: session.notes ?? '',
    };

    switch (session.format) {
      case 'COMPETITION': {
        const config = session.compConfig ?? this.config();
        this.mode.set('COMP');
        this.config.set(config);
        this.competitionName.set(session.name ?? '');
        this.levels.set(
          session.competitionEntries.map((entry) =>
            entryToLevel(entry, config),
          ),
        );
        this.ensureLevels();
        this.model.update((m) => ({ ...m, ...base, discipline: 'BOULDER' }));
        return;
      }
      case 'HISTOGRAM': {
        const scaleIds: Partial<Record<Discipline, string>> = {};
        const counts: Record<Discipline, Record<string, number>> = {
          BOULDER: {},
          ROPE: {},
        };
        for (const block of session.blocks) {
          scaleIds[block.discipline] = block.scaleId;
          for (const entry of block.entries) {
            counts[block.discipline][entry.gradeId ?? SPECIAL] = entry.count;
          }
        }
        const discipline: DisciplineChoice =
          session.blocks.length > 1
            ? 'COMBO'
            : (session.blocks[0]?.discipline ?? 'BOULDER');
        this.mode.set('SCALE');
        this.model.update((m) => ({ ...m, ...base, discipline, counts }));
        // Re-seed so the session's own scales replace the defaults.
        this.seededForCombo = null;
        this.editedScaleIds.set(scaleIds);
        return;
      }
    }
  }

  protected confirmDelete(event: Event): void {
    this.confirmation.confirm({
      target: event.currentTarget as EventTarget,
      message: 'Usunąć tę sesję?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Usuń',
      rejectLabel: 'Anuluj',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', text: true },
      accept: () => this.delete(),
    });
  }

  private delete(): void {
    const id = this.sessionId();
    if (!id || this.deleting()) return;
    this.deleting.set(true);
    this.error.set(false);
    this.climbing.deleteSession(id).subscribe({
      next: () => {
        this.messages.add({
          severity: 'success',
          summary: 'Usunięto',
          detail: 'Sesja została usunięta',
          life: 3000,
        });
        void this.router.navigateByUrl('/climbing/history');
      },
      error: (error: unknown) => {
        console.warn(`SessionEntry: deleting session ${id} failed`, error);
        this.deleting.set(false);
        this.error.set(true);
      },
    });
  }
  // endregion

  private blockView(d: Discipline): BlockView {
    const counts = this.model().counts[d];
    const scale = this.scales
      .value()
      .find((s) => s.id === this.model().scaleIds[d]);
    const grades = [...(scale?.grades ?? [])].sort((a, b) => a.rank - b.rank);

    // Non-zero rows (rungs then Specjalne) scaled to the busiest bucket.
    const rows: Omit<HistogramBar, 'percent'>[] = [];
    for (const grade of grades) {
      const count = counts[grade.id] ?? 0;
      if (count > 0) rows.push({ label: grade.label, count });
    }
    // Rungs are rank-ascending, so the last graded row is the hardest.
    const peak = rows.length > 0 ? rows[rows.length - 1].label : null;
    const special = counts[SPECIAL] ?? 0;
    if (special > 0) rows.push({ label: 'Specjalne', count: special });
    const max = Math.max(1, ...rows.map((r) => r.count));

    return {
      discipline: d,
      label: DISCIPLINE_LABEL[d],
      scale,
      total: rows.reduce((sum, r) => sum + r.count, 0),
      peak,
      histogram: rows.map((r) => ({
        ...r,
        percent: Math.round((r.count / max) * 100),
      })),
    };
  }

  /** Jump straight to any step from the step tabs (scale is auto-seeded). */
  protected goTo(n: 1 | 2 | 3): void {
    this.step.set(n);
  }

  /**
   * One-line range preview of a scale (grades sorted by rank), so a less
   * experienced user recognises it, e.g. "1-9" or "V0-V17". A single grade shows
   * just its label; empty when the scale has no grades.
   */
  protected scaleSample(scale: GradeScale): string {
    const labels = [...scale.grades]
      .sort((a, b) => a.rank - b.rank)
      .map((g) => g.label);
    if (labels.length === 0) return '';
    if (labels.length === 1) return labels[0];
    return `${labels[0]}-${labels[labels.length - 1]}`;
  }

  protected countOf(d: Discipline, key: string): number {
    return this.model().counts[d][key] ?? 0;
  }

  protected increment(d: Discipline, key: string): void {
    this.setCount(d, key, this.countOf(d, key) + 1);
  }

  protected decrement(d: Discipline, key: string): void {
    this.setCount(d, key, Math.max(0, this.countOf(d, key) - 1));
  }

  private setCount(d: Discipline, key: string, value: number): void {
    this.model.update((m) => ({
      ...m,
      counts: { ...m.counts, [d]: { ...m.counts[d], [key]: value } },
    }));
  }

  /**
   * Switches session mode; entering COMP forces the boulder-only discipline,
   * so a combined pick falls back to Boulder (combined is training-only, #67).
   */
  protected setMode(mode: 'SCALE' | 'COMP'): void {
    this.mode.set(mode);
    if (mode === 'COMP') {
      this.model.update((m) => ({ ...m, discipline: 'BOULDER' }));
    }
  }

  /**
   * `p-inputnumber` can emit `null` on a manual field-clear (select-all +
   * delete) — `[min]="1"` only clamps on blur/step, not on every
   * `ngModelChange`. A null/undefined/sub-1 emission is ignored outright so
   * `positionCount`/`levels` never collapse mid-edit.
   */
  protected setPositionCount(n: number | null | undefined): void {
    if (n == null || n < 1) return;
    this.config.update((c) => ({ ...c, positionCount: n }));
    this.ensureLevels();
  }

  /**
   * Resizes `levels` to `positionCount`, preserving existing values (truncate
   * or pad with zeros — 0 = "nic climbed").
   */
  protected ensureLevels(): void {
    const count = this.config().positionCount;
    this.levels.update((current) => {
      if (current.length === count) return current;
      const next = current.slice(0, count);
      while (next.length < count) next.push(0);
      return next;
    });
  }

  protected onLevelChange(change: { index: number; level: number }): void {
    this.levels.update((a) =>
      a.map((v, i) => (i === change.index ? change.level : v)),
    );
  }

  protected canLeaveStep1(): boolean {
    if (this.mode() === 'COMP') return this.competitionName().trim() !== '';
    const { scaleIds } = this.model();
    return this.activeDisciplines().every((d) => scaleIds[d] !== null);
  }

  protected next(): void {
    if (this.step() === 1 && !this.canLeaveStep1()) return;
    if (this.step() === 1 && this.mode() === 'COMP') this.ensureLevels();
    this.step.update((s) => (s < 3 ? ((s + 1) as 1 | 2 | 3) : s));
  }

  protected back(): void {
    this.step.update((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : s));
  }

  protected submit(): void {
    if (this.submitting()) return;
    const model = this.model();

    if (this.mode() === 'COMP') {
      const cfg = this.config();
      const request: CreateSessionRequest = {
        date: this.eventDate(model),
        discipline: 'BOULDER',
        format: 'COMPETITION',
        name: this.competitionName().trim(),
        compConfig: cfg,
        durationMin: this.durationMin(model),
        kcal: model.kcal ?? undefined,
        notes: model.notes.trim() || undefined,
        competitionEntries: this.levels().map((level, i) =>
          levelToEntry(level, i + 1, cfg),
        ),
      };
      // No `rememberChoices` in COMP: no scale to remember, and boulder is
      // already the default discipline.
      this.send(request);
      return;
    }

    if (!this.canLeaveStep1() || this.totalAscents() === 0) return;
    // An edit corrects an old session — it is not "the last training".
    const remember = this.isEdit()
      ? undefined
      : () => this.rememberChoices(model);
    this.send(this.buildRequest(model), remember);
  }

  /**
   * Shared save flow: POST a new session or PUT the edited one (#94), toast,
   * and return to the history — an edited session opens expanded there.
   */
  private send(request: CreateSessionRequest, remember?: () => void): void {
    const id = this.sessionId();
    this.submitting.set(true);
    this.error.set(false);
    const save = id
      ? this.climbing.updateSession(id, request)
      : this.climbing.createSession(request);
    save.subscribe({
      next: () => {
        remember?.();
        this.messages.add({
          severity: 'success',
          summary: 'Zapisano',
          detail: id ? 'Zmiany zostały zapisane' : 'Sesja została dodana',
          life: 3000,
        });
        void this.router.navigateByUrl(
          id ? `/climbing/history?session=${id}` : '/climbing/history',
        );
      },
      error: (error: unknown) => {
        console.warn('SessionEntry: saving the session failed', error);
        this.submitting.set(false);
        this.error.set(true);
      },
    });
  }

  /** The session moment as ISO; an edit keeps its original time of day. */
  private eventDate(model: SessionModel): string {
    return toEventDate(model.date, this.editedDate ?? new Date()).toISOString();
  }

  /**
   * One block per active discipline that has ascents — a combined pick with an
   * empty half saves as a single-discipline session.
   */
  private buildRequest(model: SessionModel): CreateSessionRequest {
    const blocks: SessionBlockInput[] = [];
    for (const block of this.blocks()) {
      const scaleId = model.scaleIds[block.discipline];
      const counts = model.counts[block.discipline];
      if (!scaleId || block.total === 0) continue;
      const entries: SessionEntryInput[] = [];
      for (const grade of block.scale?.grades ?? []) {
        const count = counts[grade.id] ?? 0;
        if (count > 0) entries.push({ gradeId: grade.id, count });
      }
      const special = counts[SPECIAL] ?? 0;
      if (special > 0) entries.push({ gradeId: null, count: special });
      blocks.push({ discipline: block.discipline, scaleId, entries });
    }

    return {
      date: this.eventDate(model),
      format: 'HISTOGRAM',
      durationMin: this.durationMin(model),
      kcal: model.kcal ?? undefined,
      notes: model.notes.trim() || undefined,
      blocks,
    };
  }

  /**
   * HH:MM:SS collapsed to whole minutes — the backend stores `durationMin`
   * (minutes), so seconds round to the nearest minute. Undefined when blank.
   */
  private durationMin(model: SessionModel): number | undefined {
    const total =
      (model.hours ?? 0) * 60 +
      (model.minutes ?? 0) +
      (model.seconds ?? 0) / 60;
    return total > 0 ? Math.round(total) : undefined;
  }

  /** "Remember the last training": the discipline pick and each used scale. */
  private rememberChoices(model: SessionModel): void {
    localStorage.setItem(LAST_DISCIPLINE, model.discipline);
    const combo = model.discipline === 'COMBO';
    for (const d of this.activeDisciplines()) {
      const scaleId = model.scaleIds[d];
      if (scaleId) localStorage.setItem(lastScaleKey(d, combo), scaleId);
    }
  }
}
