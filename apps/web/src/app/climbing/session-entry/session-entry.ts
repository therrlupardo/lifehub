import { httpResource } from '@angular/common/http';
import {
  Component,
  computed,
  effect,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { form, FormField } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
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
  SessionEntryInput,
} from '../climbing.service';
import {
  CompetitionConfig,
  levelToEntry,
  resultKind,
  summarize,
} from '../competition/competition-ladder';
import { Icon } from '../../shared/icon/icon';
import { CompetitionStep } from '../competition/competition-step';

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
 * training, so a zeroed clock is replaced with "now" — the time is never zeroed
 * (dates convention). A same-day pick that still holds a time is left untouched.
 */
function toEventDate(picked: Date): Date {
  const zeroed =
    picked.getHours() === 0 &&
    picked.getMinutes() === 0 &&
    picked.getSeconds() === 0 &&
    picked.getMilliseconds() === 0;
  if (!zeroed) return picked;
  const now = new Date();
  return new Date(
    picked.getFullYear(),
    picked.getMonth(),
    picked.getDate(),
    now.getHours(),
    now.getMinutes(),
    now.getSeconds(),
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
 */
@Component({
  selector: 'lh-session-entry',
  imports: [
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
    Icon,
  ],
  templateUrl: './session-entry.html',
  styleUrl: './session-entry.scss',
  // None so BEM class names (all `lh-*`-prefixed) can reach the inner elements
  // of PrimeNG inputs (e.g. the time-field width) without `::ng-deep`.
  encapsulation: ViewEncapsulation.None,
})
export class SessionEntry {
  private readonly climbing = inject(ClimbingService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  /** Whether the current scales were seeded for the combined pick; null = not yet. */
  private seededForCombo: boolean | null = null;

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
  protected readonly compSquares = computed(() =>
    this.levels().map((level, i) => ({
      position: i + 1,
      kind: resultKind(level, this.config()),
    })),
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
    // each has its own defaults (see `seedScale`).
    effect(() => {
      const list = this.scales.value();
      const combo = this.isCombo();
      if (list.length === 0 || combo === this.seededForCombo) return;
      this.seededForCombo = combo;
      this.model.update((m) => ({
        ...m,
        scaleIds: {
          BOULDER: seedScale(list, 'BOULDER', combo),
          ROPE: seedScale(list, 'ROPE', combo),
        },
      }));
    });
  }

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
        date: toEventDate(model.date).toISOString(),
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
    this.send(this.buildRequest(model), () => this.rememberChoices(model));
  }

  /** Shared save flow: POST the session, toast, and redirect on success. */
  private send(request: CreateSessionRequest, remember?: () => void): void {
    this.submitting.set(true);
    this.error.set(false);
    this.climbing.createSession(request).subscribe({
      next: () => {
        remember?.();
        this.messages.add({
          severity: 'success',
          summary: 'Zapisano',
          detail: 'Sesja została dodana',
          life: 3000,
        });
        void this.router.navigateByUrl('/climbing/history');
      },
      error: () => {
        this.submitting.set(false);
        this.error.set(true);
      },
    });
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
      date: toEventDate(model.date).toISOString(),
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
