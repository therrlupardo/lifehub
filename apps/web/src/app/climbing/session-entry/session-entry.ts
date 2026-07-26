import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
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

/** Sentinel key for the ungraded "Specjalne" bucket in the counts map. */
const SPECIAL = '__special__';

const LAST_DISCIPLINE = 'lh.climbing.lastDiscipline';
const LAST_SCALE = 'lh.climbing.lastScaleId';

/** A histogram row shown in the step-3 summary. */
interface SummaryRow {
  label: string;
  count: number;
}

/**
 * Three-step climbing-session entry (ticket 011): (1) when/discipline/scale,
 * (2) per-grade −/+ steppers plus the "Specjalne" bucket, (3) metadata and a
 * histogram summary. The entry is created AFTER the session — there are no
 * per-ascent timestamps. Only the histogram format lives here; competitions
 * are a separate flow (#19).
 */
@Component({
  selector: 'lh-session-entry',
  imports: [
    FormsModule,
    ButtonModule,
    CardModule,
    DatePickerModule,
    InputNumberModule,
    SelectModule,
    SelectButtonModule,
    TextareaModule,
  ],
  templateUrl: './session-entry.html',
  styleUrl: './session-entry.scss',
})
export class SessionEntry implements OnInit {
  private readonly climbing = inject(ClimbingService);
  private readonly router = inject(Router);

  protected readonly step = signal<1 | 2 | 3>(1);
  protected readonly scales = signal<GradeScale[]>([]);
  protected readonly loadingScales = signal(true);

  // Step 1 — when / discipline / scale.
  protected readonly date = signal<Date>(new Date());
  protected readonly maxDate = new Date();
  protected readonly discipline = signal<Discipline>('BOULDER');
  protected readonly disciplineOptions = [
    { label: 'Boulder', value: 'BOULDER' as Discipline },
    { label: 'Lina', value: 'ROPE' as Discipline },
  ];
  protected readonly scaleId = signal<string | null>(null);

  // Step 2 — counts keyed by gradeId, plus the SPECIAL bucket.
  protected readonly counts = signal<Record<string, number>>({});

  // Step 3 — metadata.
  protected readonly hours = signal<number | null>(null);
  protected readonly minutes = signal<number | null>(null);
  protected readonly seconds = signal<number | null>(null);
  protected readonly kcal = signal<number | null>(null);
  protected readonly notes = signal<string>('');

  protected readonly submitting = signal(false);
  protected readonly error = signal(false);

  protected readonly selectedScale = computed(() =>
    this.scales().find((s) => s.id === this.scaleId()),
  );

  /** Total ascents across every rung and the Specjalne bucket. */
  protected readonly totalAscents = computed(() =>
    Object.values(this.counts()).reduce((sum, n) => sum + n, 0),
  );

  /** Non-zero rows (rungs then Specjalne) for the step-3 histogram summary. */
  protected readonly summary = computed<SummaryRow[]>(() => {
    const counts = this.counts();
    const rows: SummaryRow[] = [];
    for (const grade of this.selectedScale()?.grades ?? []) {
      const count = counts[grade.id] ?? 0;
      if (count > 0) rows.push({ label: grade.label, count });
    }
    const special = counts[SPECIAL] ?? 0;
    if (special > 0) rows.push({ label: 'Specjalne', count: special });
    return rows;
  });

  protected readonly specialKey = SPECIAL;

  ngOnInit(): void {
    this.restoreLastDiscipline();
    this.climbing.listScales().subscribe((scales) => {
      this.scales.set(scales);
      this.loadingScales.set(false);
      this.restoreOrDefaultScale(scales);
    });
  }

  protected countOf(key: string): number {
    return this.counts()[key] ?? 0;
  }

  protected increment(key: string): void {
    this.counts.update((c) => ({ ...c, [key]: (c[key] ?? 0) + 1 }));
  }

  protected decrement(key: string): void {
    this.counts.update((c) => ({ ...c, [key]: Math.max(0, (c[key] ?? 0) - 1) }));
  }

  protected canLeaveStep1(): boolean {
    return this.scaleId() !== null;
  }

  protected next(): void {
    if (this.step() === 1 && !this.canLeaveStep1()) return;
    this.step.update((s) => (s < 3 ? ((s + 1) as 1 | 2 | 3) : s));
  }

  protected back(): void {
    this.step.update((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : s));
  }

  protected submit(): void {
    if (this.submitting()) return;
    const scaleId = this.scaleId();
    if (!scaleId) return;

    this.submitting.set(true);
    this.error.set(false);
    this.climbing.createSession(this.buildRequest(scaleId)).subscribe({
      next: () => {
        this.rememberChoices(scaleId);
        void this.router.navigateByUrl('/');
      },
      error: () => {
        this.submitting.set(false);
        this.error.set(true);
      },
    });
  }

  private buildRequest(scaleId: string): CreateSessionRequest {
    const counts = this.counts();
    const entries: SessionEntryInput[] = [];
    for (const grade of this.selectedScale()?.grades ?? []) {
      const count = counts[grade.id] ?? 0;
      if (count > 0) entries.push({ gradeId: grade.id, count });
    }
    const special = counts[SPECIAL] ?? 0;
    if (special > 0) entries.push({ gradeId: null, count: special });

    return {
      date: this.date().toISOString(),
      discipline: this.discipline(),
      format: 'HISTOGRAM',
      scaleId,
      durationMin: this.durationMin(),
      kcal: this.kcal() ?? undefined,
      notes: this.notes().trim() || undefined,
      entries,
    };
  }

  /**
   * HH:MM:SS collapsed to whole minutes — the backend stores `durationMin`
   * (minutes) so seconds round to the nearest minute. Undefined when blank.
   */
  private durationMin(): number | undefined {
    const total =
      (this.hours() ?? 0) * 60 +
      (this.minutes() ?? 0) +
      (this.seconds() ?? 0) / 60;
    return total > 0 ? Math.round(total) : undefined;
  }

  private restoreLastDiscipline(): void {
    const last = localStorage.getItem(LAST_DISCIPLINE);
    if (last === 'BOULDER' || last === 'ROPE') this.discipline.set(last);
  }

  private restoreOrDefaultScale(scales: GradeScale[]): void {
    const last = localStorage.getItem(LAST_SCALE);
    const remembered = scales.find((s) => s.id === last);
    this.scaleId.set(remembered?.id ?? scales[0]?.id ?? null);
  }

  private rememberChoices(scaleId: string): void {
    localStorage.setItem(LAST_DISCIPLINE, this.discipline());
    localStorage.setItem(LAST_SCALE, scaleId);
  }
}
