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
import { form, FormField, required } from '@angular/forms/signals';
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
  SessionEntryInput,
} from '../climbing.service';
import {
  CompetitionConfig,
  levelToEntry,
  resultKind,
  summarize,
} from '../competition/competition-ladder';
import { CompetitionStep } from '../competition/competition-step';

/** Sentinel key for the ungraded "Specjalne" bucket in the counts map. */
const SPECIAL = '__special__';

const LAST_DISCIPLINE = 'lh.climbing.lastDiscipline';
const LAST_SCALE = 'lh.climbing.lastScaleId';

/** The whole session as one signal-form model. */
interface SessionModel {
  date: Date;
  discipline: Discipline;
  scaleId: string | null;
  counts: Record<string, number>;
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

function initialDiscipline(): Discipline {
  const last = localStorage.getItem(LAST_DISCIPLINE);
  return last === 'ROPE' ? 'ROPE' : 'BOULDER';
}

/**
 * Three-step climbing-session entry (ticket 011): (1) when/discipline/scale,
 * (2) per-grade −/+ steppers plus the "Specjalne" bucket, (3) metadata and a
 * histogram summary. The whole session is one Angular signal form bound to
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

  protected readonly step = signal<1 | 2 | 3>(1);

  /** Grade scales, loaded reactively (GET fires inside an effect). */
  protected readonly scales = httpResource<GradeScale[]>(
    () => '/api/climbing/scales',
    { defaultValue: [] },
  );

  protected readonly model = signal<SessionModel>({
    date: new Date(),
    discipline: initialDiscipline(),
    scaleId: null,
    counts: {},
    hours: null,
    minutes: null,
    seconds: null,
    kcal: null,
    notes: '',
  });

  /** Signal form over the model; a real form, not scattered signals. */
  protected readonly sessionForm = form(this.model, (path) => {
    required(path.scaleId, { message: 'Wybierz skalę' });
  });

  /** Today's local midnight — the datepicker must never allow the future. */
  protected readonly maxDate = new Date();
  protected readonly disciplineOptions = [
    { label: 'Boulder', value: 'BOULDER' as Discipline },
    { label: 'Lina', value: 'ROPE' as Discipline },
  ];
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
    { label: 'Trening', value: 'SCALE' as const },
    { label: '🏆 Zawody', value: 'COMP' as const },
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

  protected readonly selectedScale = computed(() =>
    this.scales.value().find((s) => s.id === this.model().scaleId),
  );

  protected readonly totalAscents = computed(() =>
    Object.values(this.model().counts).reduce((sum, n) => sum + n, 0),
  );

  /** Non-zero rows (rungs then Specjalne) scaled to the busiest bucket. */
  protected readonly histogram = computed<HistogramBar[]>(() => {
    const counts = this.model().counts;
    const rows: Omit<HistogramBar, 'percent'>[] = [];
    for (const grade of this.selectedScale()?.grades ?? []) {
      const count = counts[grade.id] ?? 0;
      if (count > 0) rows.push({ label: grade.label, count });
    }
    const special = counts[SPECIAL] ?? 0;
    if (special > 0) rows.push({ label: 'Specjalne', count: special });

    const max = Math.max(1, ...rows.map((r) => r.count));
    return rows.map((r) => ({
      ...r,
      percent: Math.round((r.count / max) * 100),
    }));
  });

  constructor() {
    // Seed the scale once the list arrives: last-used, else the first scale.
    effect(() => {
      const list = this.scales.value();
      if (list.length === 0 || this.model().scaleId !== null) return;
      const last = localStorage.getItem(LAST_SCALE);
      const chosen = list.find((s) => s.id === last)?.id ?? list[0].id;
      this.model.update((m) => ({ ...m, scaleId: chosen }));
    });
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

  protected countOf(key: string): number {
    return this.model().counts[key] ?? 0;
  }

  protected increment(key: string): void {
    this.model.update((m) => ({
      ...m,
      counts: { ...m.counts, [key]: (m.counts[key] ?? 0) + 1 },
    }));
  }

  protected decrement(key: string): void {
    this.model.update((m) => ({
      ...m,
      counts: { ...m.counts, [key]: Math.max(0, (m.counts[key] ?? 0) - 1) },
    }));
  }

  /** Switches session mode; entering COMP forces the boulder-only discipline. */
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
    return this.model().scaleId !== null;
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

    if (model.scaleId === null || this.totalAscents() === 0) return;
    this.send(this.buildRequest(model, model.scaleId), () =>
      this.rememberChoices(model),
    );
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

  private buildRequest(
    model: SessionModel,
    scaleId: string,
  ): CreateSessionRequest {
    const entries: SessionEntryInput[] = [];
    for (const grade of this.selectedScale()?.grades ?? []) {
      const count = model.counts[grade.id] ?? 0;
      if (count > 0) entries.push({ gradeId: grade.id, count });
    }
    const special = model.counts[SPECIAL] ?? 0;
    if (special > 0) entries.push({ gradeId: null, count: special });

    return {
      date: toEventDate(model.date).toISOString(),
      discipline: model.discipline,
      format: 'HISTOGRAM',
      scaleId,
      durationMin: this.durationMin(model),
      kcal: model.kcal ?? undefined,
      notes: model.notes.trim() || undefined,
      entries,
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

  private rememberChoices(model: SessionModel): void {
    localStorage.setItem(LAST_DISCIPLINE, model.discipline);
    if (model.scaleId) localStorage.setItem(LAST_SCALE, model.scaleId);
  }
}
