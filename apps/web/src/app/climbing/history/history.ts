import {
  Component,
  effect,
  OnDestroy,
  signal,
  viewChild,
  ViewEncapsulation,
  type ElementRef,
} from '@angular/core';
import { inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../shared/icon/icon';
import {
  ClimbingService,
  type Discipline,
  type SessionBlockSummary,
  type SessionListItem,
} from '../climbing.service';

const PAGE_SIZE = 20;

const DISCIPLINE_LABEL: Record<Discipline, string> = {
  BOULDER: 'Boulder',
  ROPE: 'Lina',
};

/**
 * "Historia wspinania" (#44): the session history, newest first, as a single
 * reverse-chronological feed. Each row carries the enriched summary (ascent
 * total + compact histogram, computed by the API) and expands in place to the
 * full per-grade breakdown, metadata and note. A combined boulder + rope
 * training (#67) carries a "Boulder + lina" badge, shared time/kcal and one
 * mini-summary per discipline block. Pages load on scroll via an
 * IntersectionObserver sentinel. Folded from prototype variant A.
 */
@Component({
  selector: 'lh-climbing-history',
  imports: [RouterLink, Icon],
  templateUrl: './history.html',
  styleUrl: './history.scss',
  encapsulation: ViewEncapsulation.None,
})
export class History implements OnDestroy {
  private readonly climbing = inject(ClimbingService);

  /** Sentinel at the end of the feed; visible → load the next page. */
  private readonly sentinel = viewChild<ElementRef<HTMLElement>>('sentinel');
  private observer?: IntersectionObserver;

  protected readonly items = signal<SessionListItem[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal(false);
  /** No more pages after the current cursor. */
  protected readonly done = signal(false);
  /** True until the first page resolves (drives the initial spinner vs empty). */
  protected readonly initial = signal(true);
  /** Total sessions dated within the current calendar year; null until fetched. */
  protected readonly thisYear = signal<number | null>(null);
  protected readonly year = new Date().getFullYear();

  private cursor: string | null = null;
  private readonly open = signal<string | null>(null);

  constructor() {
    this.loadMore();
    this.climbing
      .sessionStats()
      .subscribe(({ thisYear }) => this.thisYear.set(thisYear));

    // The sentinel only exists in the DOM once the `@else` branch of the
    // template renders (i.e. after the first page loads), so it can't be
    // observed from ngAfterViewInit — that runs while we're still on the
    // "Ładowanie…" branch and `sentinel()` is undefined. Reacting to the
    // viewChild signal instead means we (re-)attach the observer whenever
    // the sentinel appears, including across subsequent pages.
    if (typeof IntersectionObserver === 'undefined') return;
    effect(() => {
      const el = this.sentinel()?.nativeElement;
      this.observer?.disconnect();
      if (!el) return;
      this.observer = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) this.loadMore();
      });
      this.observer.observe(el);
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  /** Fetches the next page and appends it; no-op while loading or exhausted. */
  protected loadMore(): void {
    if (this.loading() || this.done()) return;
    this.loading.set(true);
    this.error.set(false);
    console.info(
      `[history] fetching sessions cursor=${this.cursor ?? 'start'}`,
    );
    this.climbing.listSessions(this.cursor, PAGE_SIZE).subscribe({
      next: (page) => {
        this.items.update((cur) => [...cur, ...page.items]);
        this.cursor = page.nextCursor;
        this.done.set(page.nextCursor === null);
        this.loading.set(false);
        this.initial.set(false);
        console.info(`[history] fetched ${page.items.length}`);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
        this.initial.set(false);
      },
    });
  }

  /** Retry after an error — clears the flag and re-requests the same cursor. */
  protected retry(): void {
    this.error.set(false);
    this.loadMore();
  }

  protected isOpen(id: string): boolean {
    return this.open() === id;
  }
  protected toggle(id: string): void {
    this.open.update((cur) => (cur === id ? null : id));
  }

  /** A boulder + rope training in one session (#67). */
  protected isCombo(s: SessionListItem): boolean {
    return s.disciplines.length > 1;
  }

  /**
   * Competition → trophy; otherwise the icon of the (first) discipline —
   * boulder for a combined session, whose badge tells it apart.
   */
  protected discIcon(s: SessionListItem): string {
    if (s.format === 'COMPETITION') return 'climbing/trophy';
    return s.disciplines[0] === 'ROPE'
      ? 'climbing/mountain-climbing'
      : 'climbing/rock';
  }

  protected disciplineLabel(s: SessionListItem): string {
    return this.isCombo(s)
      ? 'Boulder + lina'
      : DISCIPLINE_LABEL[s.disciplines[0] ?? 'BOULDER'];
  }
  protected blockLabel(b: SessionBlockSummary): string {
    return DISCIPLINE_LABEL[b.discipline];
  }
  protected scaleLabel(s: SessionListItem): string {
    return s.blocks.map((b) => b.scaleName).join(' · ') || '—';
  }

  /** Hardest graded bucket with ascents ("szczyt"); null when none. */
  protected peak(b: SessionBlockSummary): string | null {
    const graded = b.histogram.filter((h) => !h.special && h.count > 0);
    return graded.length ? graded[graded.length - 1].label : null;
  }

  /** Bar height 3–34px scaled to the block's own max bucket. */
  protected barHeight(b: SessionBlockSummary, count: number): number {
    const max = Math.max(1, ...b.histogram.map((h) => h.count));
    return Math.round(3 + (count / max) * 31);
  }

  /** Horizontal bar width 4–100% scaled to the block's own max bucket. */
  protected barWidthPct(b: SessionBlockSummary, count: number): number {
    const max = Math.max(1, ...b.histogram.map((h) => h.count));
    return Math.round(4 + (count / max) * 96);
  }

  /** Polish plural of "trening" for the header count (1 / 2-4 / 5+, with the teens exception). */
  protected trainingWord(n: number): string {
    if (n === 1) return 'trening';
    const lastDigit = n % 10;
    const lastTwo = n % 100;
    if (lastDigit >= 2 && lastDigit <= 4 && !(lastTwo >= 12 && lastTwo <= 14)) {
      return 'treningi';
    }
    return 'treningów';
  }

  protected fmtDate(iso: string): string {
    return new Date(iso).toLocaleDateString('pl-PL', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }
}
