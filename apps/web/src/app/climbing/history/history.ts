import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  Injector,
  OnDestroy,
  signal,
  viewChild,
  ViewEncapsulation,
  type ElementRef,
} from '@angular/core';
import { inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ErrorNotifier } from '../../errors/error-notifier';
import { isHandledGlobally } from '../../errors/error.interceptor';
import { ButtonModule } from 'primeng/button';
import { ConfirmPopup } from 'primeng/confirmpopup';
import { DatePickerModule } from 'primeng/datepicker';
import type { Subscription } from 'rxjs';
import { Icon } from '../../shared/icon/icon';
import { entryToLevel } from '../competition/competition-ladder';
import { CompetitionMap } from '../competition/competition-map';
import { CompetitionStep } from '../competition/competition-step';
import {
  ClimbingService,
  type Discipline,
  type SessionBlockSummary,
  type SessionDayRange,
  type SessionListItem,
} from '../climbing.service';
import {
  calendarDayAsLocalDate,
  historyRangeLabel,
  historyRangePresets,
  localDateAsCalendarDay,
  parseHistoryRange,
  type HistoryRangePreset,
} from './history-range';

const PAGE_SIZE = 20;

/**
 * How many extra pages a `?session=<id>` deep link may fetch while looking for
 * its session (a goal year's worth of sessions fits comfortably).
 */
const DEEP_LINK_MAX_PAGES = 25;

const DISCIPLINE_LABEL: Record<Discipline, string> = {
  BOULDER: 'Boulder',
  ROPE: 'Lina',
};

/**
 * "Historia wspinania" (#44): the session history, newest first, as a single
 * reverse-chronological feed. Each row carries the enriched summary (ascent
 * total + compact histogram, computed by the API) and expands in place to the
 * full per-grade breakdown, metadata and note. A combined boulder + rope
 * training (#67) is labelled "Boulder + lina" and stacks one captioned
 * mini-histogram per discipline block. A competition shows its route map
 * collapsed and the full read-only route list once expanded. Pages load on scroll via an
 * IntersectionObserver sentinel. Folded from prototype variant A.
 *
 * `?session=<id>` deep-links to one session (#48, goal contribution history):
 * it starts expanded, and pages load until it is in the feed, then it is
 * scrolled into view.
 *
 * An expanded session can be edited (opens the prefilled stepper) or deleted
 * after confirmation, which drops it from the feed in place (#94).
 *
 * A day filter (#95) — one day or a range from the picker, or a quick preset —
 * lives in `?from=&to=` so a filtered history can be linked and refreshed;
 * changing it restarts the feed, and infinite scroll pages within it.
 */
@Component({
  selector: 'lh-climbing-history',
  imports: [
    RouterLink,
    FormsModule,
    ButtonModule,
    ConfirmPopup,
    DatePickerModule,
    Icon,
    CompetitionMap,
    CompetitionStep,
  ],
  providers: [ConfirmationService],
  templateUrl: './history.html',
  styleUrl: './history.scss',
  encapsulation: ViewEncapsulation.None,
})
export class History implements OnDestroy {
  private readonly climbing = inject(ClimbingService);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly confirmation = inject(ConfirmationService);
  private readonly messages = inject(MessageService);
  private readonly errors = inject(ErrorNotifier);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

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
  /** The in-flight page request, cancelled when the filter changes. */
  private pageRequest?: Subscription;
  /** Per-route ladder levels of a competition, computed once per item. */
  private readonly levelsCache = new WeakMap<SessionListItem, number[]>();
  private readonly open = signal<string | null>(null);
  /** Id of the session whose delete request is in flight. */
  protected readonly deleting = signal<string | null>(null);

  // region day filter
  /** The applied filter, mirrored from `?from=&to=`; null = whole history. */
  protected readonly range = signal<SessionDayRange | null>(null);
  /** The picker's selection while it is open: `[start, end | null]`. */
  protected readonly pickerValue = signal<Date[] | null>(null);
  protected readonly today = new Date();
  protected readonly presets = historyRangePresets(this.today);
  protected readonly rangeLabel = computed(() => {
    const range = this.range();
    return range ? historyRangeLabel(range) : '';
  });
  protected readonly activePreset = computed(() => {
    const range = this.range();
    return (
      this.presets.find(
        (preset) =>
          preset.range.from === range?.from && preset.range.to === range?.to,
      ) ?? null
    );
  });
  // endregion

  // region deep link
  /** Session requested via `?session=<id>`, until it is found (or given up on). */
  private pendingSession: string | null = null;
  private deepLinkPages = 0;
  // endregion

  constructor() {
    const session = this.route.snapshot.queryParamMap.get('session');
    if (session) {
      this.pendingSession = session;
      this.open.set(session);
    }
    // Emits the current params at once, then on every filter change.
    let first = true;
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe((params) => {
        const range = parseHistoryRange(params);
        const current = this.range();
        if (
          !first &&
          range?.from === current?.from &&
          range?.to === current?.to
        ) {
          return;
        }
        if (!first) {
          // A new filter replaces the deep-linked view.
          this.pendingSession = null;
          this.open.set(null);
        }
        first = false;
        this.range.set(range);
        this.pickerValue.set(
          range
            ? [
                calendarDayAsLocalDate(range.from),
                calendarDayAsLocalDate(range.to),
              ]
            : null,
        );
        this.restartFeed();
      });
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
    const range = this.range();
    console.info(
      `[history] fetching sessions cursor=${this.cursor ?? 'start'} range=${range ? `${range.from}..${range.to}` : 'all'}`,
    );
    this.pageRequest = this.climbing
      .listSessions(this.cursor, PAGE_SIZE, range)
      .subscribe({
        next: (page) => {
          this.items.update((cur) => [...cur, ...page.items]);
          this.cursor = page.nextCursor;
          this.done.set(page.nextCursor === null);
          this.loading.set(false);
          this.initial.set(false);
          console.info(`[history] fetched ${page.items.length}`);
          this.revealPendingSession();
        },
        error: () => {
          this.error.set(true);
          this.loading.set(false);
          this.initial.set(false);
        },
      });
  }

  /** DOM id of a session card — the `?session=<id>` scroll target. */
  protected sessionAnchor(id: string): string {
    return `session-${id}`;
  }

  /**
   * Deep link: once the requested session is in the feed, scroll it into view;
   * otherwise keep paging (bounded) until it shows up or the feed ends.
   */
  private revealPendingSession(): void {
    const id = this.pendingSession;
    if (!id) return;
    if (this.items().some((item) => item.id === id)) {
      this.pendingSession = null;
      afterNextRender(
        () =>
          this.document
            .getElementById(this.sessionAnchor(id))
            ?.scrollIntoView?.({ block: 'start', behavior: 'smooth' }),
        { injector: this.injector },
      );
      return;
    }
    if (this.done() || this.deepLinkPages >= DEEP_LINK_MAX_PAGES) {
      console.warn(
        `[history] deep-linked session ${id} not found after ${this.deepLinkPages} extra pages`,
      );
      this.pendingSession = null;
      return;
    }
    this.deepLinkPages++;
    this.loadMore();
  }

  // region day filter actions
  /** Applies the picker's selection once it closes; a lone start is one day. */
  protected applyPicked(): void {
    const [start, end] = this.pickerValue() ?? [];
    if (!start) return;
    this.applyRange({
      from: localDateAsCalendarDay(start),
      to: localDateAsCalendarDay(end ?? start),
    });
  }

  protected applyPreset(preset: HistoryRangePreset): void {
    this.applyRange(preset.range);
  }

  protected clearRange(): void {
    this.applyRange(null);
  }

  /** Writes the filter to the URL; the query-param subscription reloads. */
  private applyRange(range: SessionDayRange | null): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        from: range?.from ?? null,
        to: range?.to ?? null,
        session: null,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  /** Drops the loaded feed (and any in-flight page) and loads the first page. */
  private restartFeed(): void {
    this.pageRequest?.unsubscribe();
    this.items.set([]);
    this.cursor = null;
    this.done.set(false);
    this.loading.set(false);
    this.error.set(false);
    this.initial.set(true);
    this.loadMore();
  }
  // endregion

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

  // region delete
  protected confirmDelete(event: Event, session: SessionListItem): void {
    this.confirmation.confirm({
      target: event.currentTarget as EventTarget,
      message: 'Usunąć tę sesję?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Usuń',
      rejectLabel: 'Anuluj',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', text: true },
      accept: () => this.delete(session),
    });
  }

  /** Deletes the session and drops it from the feed and the year count. */
  private delete(session: SessionListItem): void {
    if (this.deleting()) return;
    this.deleting.set(session.id);
    this.climbing.deleteSession(session.id).subscribe({
      next: () => {
        this.deleting.set(null);
        this.items.update((items) =>
          items.filter((item) => item.id !== session.id),
        );
        if (new Date(session.date).getFullYear() === this.year) {
          this.thisYear.update((count) =>
            count === null ? null : Math.max(0, count - 1),
          );
        }
        this.messages.add({
          severity: 'success',
          summary: 'Usunięto',
          detail: 'Sesja została usunięta',
          life: 3000,
        });
      },
      error: (error: unknown) => {
        console.warn(`[history] deleting session ${session.id} failed`, error);
        this.deleting.set(null);
        if (!isHandledGlobally(error)) {
          this.errors.error('Błąd', 'Nie udało się usunąć sesji');
        }
      },
    });
  }
  // endregion

  /** A competition's routes as ladder levels (0 = nothing), by position. */
  protected compLevels(s: SessionListItem): number[] {
    const comp = s.competition;
    if (!comp) return [];
    let levels = this.levelsCache.get(s);
    if (!levels) {
      levels = comp.entries.map((e) => entryToLevel(e, comp.config));
      this.levelsCache.set(s, levels);
    }
    return levels;
  }

  /** A boulder + rope training in one session (#67). */
  protected isCombo(s: SessionListItem): boolean {
    return s.disciplines.length > 1;
  }

  /**
   * Competition → trophy; otherwise the icon of the (first) discipline —
   * boulder for a combined session, whose label tells it apart.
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
