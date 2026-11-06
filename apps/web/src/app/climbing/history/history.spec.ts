import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  ConfirmationService,
  MessageService,
  type Confirmation,
} from 'primeng/api';
import { History } from './history';
import type { SessionListItem, SessionPage } from '../climbing.service';

const item = (over: Partial<SessionListItem> = {}): SessionListItem => ({
  id: 's1',
  date: '2026-07-22T18:30:00+02:00',
  disciplines: ['BOULDER'],
  format: 'HISTOGRAM',
  name: null,
  totalAscents: 11,
  blocks: [
    {
      discipline: 'BOULDER',
      scaleName: 'Font',
      totalAscents: 11,
      histogram: [
        { label: '4', count: 4, special: false },
        { label: '5', count: 6, special: false },
        { label: 'Specjalne', count: 1, special: true },
      ],
    },
  ],
  competition: null,
  durationMin: 90,
  kcal: 500,
  notes: 'nice one',
  ...over,
});

describe('History (#44)', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [History],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        MessageService,
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  const flushFirstPage = (
    page: SessionPage,
    thisYear = 3,
  ): ComponentFixture<History> => {
    const fixture = TestBed.createComponent(History);
    const req = httpMock.expectOne((r) => r.url === '/api/climbing/sessions');
    expect(req.request.params.get('limit')).toBe('20');
    expect(req.request.params.get('cursor')).toBeNull();
    req.flush(page);
    httpMock.expectOne('/api/climbing/stats').flush({ thisYear });
    fixture.detectChanges();
    return fixture;
  };

  it('renders a session row with its ascent total and note', () => {
    const fixture = flushFirstPage({ items: [item()], nextCursor: null });
    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('22 lipca 2026');
    expect(el.textContent).toContain('11');
    // one bar per histogram bucket
    expect(el.querySelectorAll('.lh-history__bar').length).toBe(3);
    // done → sentinel renders empty, no more requests
    expect(
      el.querySelector('[data-testid="history-sentinel"]')?.textContent?.trim(),
    ).toBe('');
  });

  it('shows a horizontal histogram row per bucket once expanded, hiding the mini bars', () => {
    const fixture = flushFirstPage({ items: [item()], nextCursor: null });
    const el = fixture.nativeElement as HTMLElement;

    el.querySelector<HTMLButtonElement>('.lh-history__row')?.click();
    fixture.detectChanges();

    // Collapsed mini-bars are gone; one horizontal row per bucket instead.
    expect(el.querySelectorAll('.lh-history__bar').length).toBe(0);
    expect(el.querySelectorAll('.lh-history__hist-row').length).toBe(3);
    expect(el.querySelector('.lh-history__notes')?.textContent).toBe(
      'nice one',
    );
  });

  /** Makes the component's confirmation popup accept immediately. */
  function autoConfirm(fixture: ComponentFixture<History>): void {
    const confirmation = fixture.debugElement.injector.get(ConfirmationService);
    vi.spyOn(confirmation, 'confirm').mockImplementation(
      (options: Confirmation) => {
        options.accept?.();
        return confirmation;
      },
    );
  }

  it('deletes an expanded session after confirmation and drops it from the feed (#94)', () => {
    const year = new Date().getFullYear();
    const fixture = flushFirstPage(
      {
        items: [
          item({ id: 'a', date: `${year}-03-01T18:00:00Z` }),
          item({ id: 'b' }),
        ],
        nextCursor: null,
      },
      5,
    );
    const el = fixture.nativeElement as HTMLElement;
    autoConfirm(fixture);
    const addSpy = vi.spyOn(TestBed.inject(MessageService), 'add');

    el.querySelector<HTMLButtonElement>('.lh-history__row')?.click();
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>(
      '[data-testid="delete-session"]',
    )?.click();

    const req = httpMock.expectOne('/api/climbing/sessions/a');
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
    fixture.detectChanges();

    expect(el.querySelectorAll('.lh-history__row').length).toBe(1);
    expect(el.textContent).toContain('4 treningi');
    expect(addSpy).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
  });

  /** Expands the only row, deletes it and answers the DELETE with `status`. */
  function failDelete(status: number) {
    const fixture = flushFirstPage({ items: [item()], nextCursor: null });
    const el = fixture.nativeElement as HTMLElement;
    autoConfirm(fixture);
    const addSpy = vi.spyOn(TestBed.inject(MessageService), 'add');
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    el.querySelector<HTMLButtonElement>('.lh-history__row')?.click();
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>(
      '[data-testid="delete-session"]',
    )?.click();
    httpMock
      .expectOne('/api/climbing/sessions/s1')
      .flush('boom', { status, statusText: 'Error' });
    fixture.detectChanges();
    return { el, addSpy };
  }

  it('keeps the session and shows an error toast when deleting fails (#94)', () => {
    const { el, addSpy } = failDelete(409);
    expect(el.querySelectorAll('.lh-history__row').length).toBe(1);
    expect(addSpy).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error' }),
    );
  });

  it('leaves a server error to the global error toast (#93)', () => {
    const { el, addSpy } = failDelete(500);
    expect(el.querySelectorAll('.lh-history__row').length).toBe(1);
    expect(addSpy).not.toHaveBeenCalled();
  });

  it('links an expanded session to its edit form (#94)', () => {
    const fixture = flushFirstPage({ items: [item()], nextCursor: null });
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="edit-session"]')).toBeNull();

    el.querySelector<HTMLButtonElement>('.lh-history__row')?.click();
    fixture.detectChanges();

    const link = el.querySelector<HTMLAnchorElement>(
      '[data-testid="edit-session"]',
    );
    expect(link?.getAttribute('href')).toBe(
      `/climbing/sessions/${item().id}/edit`,
    );
  });

  it('renders a combined session with stacked, captioned mini-histograms (#67)', () => {
    const combo = item({
      disciplines: ['BOULDER', 'ROPE'],
      totalAscents: 14,
      blocks: [
        {
          discipline: 'BOULDER',
          scaleName: 'Murall',
          totalAscents: 9,
          histogram: [
            { label: '5', count: 4, special: false },
            { label: '6', count: 5, special: false },
            { label: '7', count: 0, special: false },
          ],
        },
        {
          discipline: 'ROPE',
          scaleName: 'Francuska',
          totalAscents: 5,
          histogram: [
            { label: '6a', count: 3, special: false },
            { label: '6b', count: 1, special: false },
            { label: 'Specjalne', count: 1, special: true },
          ],
        },
      ],
    });
    const fixture = flushFirstPage({ items: [combo], nextCursor: null });
    const el = fixture.nativeElement as HTMLElement;

    const tags = el.querySelector('.lh-history__tags')?.textContent ?? '';
    expect(tags.replace(/\s+/g, ' ').trim()).toBe(
      'Boulder + lina · Murall · Francuska',
    );
    expect(el.querySelector('.lh-history__stat')?.textContent).toContain('14');
    const boulder = el.querySelector('[data-testid="mini-BOULDER"]');
    const rope = el.querySelector('[data-testid="mini-ROPE"]');
    // Only the discipline caption — no per-block count or peak.
    expect(boulder?.textContent?.trim()).toBe('Boulder');
    expect(rope?.textContent?.trim()).toBe('Lina');
    expect(el.querySelectorAll('.lh-history__bar').length).toBe(6);

    // Expanded: one labelled histogram per block, shared time/kcal once.
    el.querySelector<HTMLButtonElement>('.lh-history__row')?.click();
    fixture.detectChanges();
    const heads = [...el.querySelectorAll('.lh-history__hist-head')].map((h) =>
      h.textContent?.replace(/\s+/g, ' ').trim(),
    );
    expect(heads).toEqual(['Boulder · Murall', 'Lina · Francuska']);
    expect(el.querySelectorAll('.lh-history__facts').length).toBe(1);
  });

  it('labels a single-discipline session with no block caption', () => {
    const fixture = flushFirstPage({ items: [item()], nextCursor: null });
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.lh-history__mini-head')).toBeNull();
    const tags = el.querySelector('.lh-history__tags')?.textContent ?? '';
    expect(tags.replace(/\s+/g, ' ').trim()).toBe('Boulder · Font');
  });

  it('shows the empty state when there are no sessions', () => {
    const fixture = flushFirstPage({ items: [], nextCursor: null });
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('[data-testid="history-empty"]')).toBeTruthy();
  });

  it('passes the cursor when loading the next page', () => {
    const fixture = flushFirstPage({
      items: [item({ id: 'a' })],
      nextCursor: 'a',
    });

    // Not done yet → a manual loadMore issues a cursored request.
    (fixture.componentInstance as unknown as { loadMore(): void }).loadMore();
    const next = httpMock.expectOne((r) => r.url === '/api/climbing/sessions');
    expect(next.request.params.get('cursor')).toBe('a');
    next.flush({ items: [item({ id: 'b' })], nextCursor: null });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.lh-history__card').length).toBe(2);
  });

  it('surfaces an error state with a retry', () => {
    const fixture = TestBed.createComponent(History);
    httpMock
      .expectOne((r) => r.url === '/api/climbing/sessions')
      .flush('boom', { status: 500, statusText: 'Server Error' });
    httpMock.expectOne('/api/climbing/stats').flush({ thisYear: 0 });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="history-error"]')).toBeTruthy();
  });

  it('shows the competition name on a COMPETITION row', () => {
    const fixture = flushFirstPage({
      items: [item({ format: 'COMPETITION', name: 'MP 2026', blocks: [] })],
      nextCursor: null,
    });
    const el = fixture.nativeElement as HTMLElement;

    const tags = el.querySelector('.lh-history__tags')?.textContent ?? '';
    expect(tags).toContain('MP 2026');
    expect(tags).not.toContain('zawody');
  });

  it('shows a competition as a route map, and the read-only route list once expanded', () => {
    const comp = item({
      format: 'COMPETITION',
      name: 'MP 2026',
      blocks: [],
      totalAscents: 2,
      competition: {
        config: { zoneCount: 2, flashTracked: true, positionCount: 3 },
        entries: [
          { position: 1, zonesReached: 2, top: true, flash: true },
          { position: 2, zonesReached: 1, top: false, flash: false },
          { position: 3, zonesReached: 0, top: false, flash: false },
        ],
      },
    });
    const fixture = flushFirstPage({ items: [comp], nextCursor: null });
    const el = fixture.nativeElement as HTMLElement;

    // Collapsed: one square per route, coloured by its result.
    const squares = el.querySelectorAll('.lh-comp-map__sq');
    expect(squares.length).toBe(3);
    expect(squares[0].classList).toContain('lh-comp-map__sq--flash');
    expect(squares[1].classList).toContain('lh-comp-map__sq--zone');
    expect(squares[2].className).not.toMatch(/--(zone|top|flash)/);
    expect(el.querySelector('button.lh-comp-map__sq')).toBeNull();

    // Expanded: the step-2 route list, inert, with the summary pills.
    el.querySelector<HTMLButtonElement>('.lh-history__row')?.click();
    fixture.detectChanges();
    expect(el.querySelector('.lh-comp-map')).toBeNull();
    expect(el.querySelectorAll('.lh-comp__row').length).toBe(3);
    const segs = el.querySelectorAll<HTMLButtonElement>('.lh-comp__seg');
    expect([...segs].every((b) => b.disabled)).toBe(true);
    expect(
      el.querySelectorAll('[data-testid^="comp-row-1"] .lh-comp__seg--fill')
        .length,
    ).toBe(4); // Z1, Z2, Top, Flash
    expect(
      el.querySelector('[data-testid="comp-pill-top"]')?.textContent,
    ).toContain('1/3');
  });

  it('falls back to "zawody" when a competition row has no name', () => {
    const fixture = flushFirstPage({
      items: [item({ format: 'COMPETITION', name: null, blocks: [] })],
      nextCursor: null,
    });
    const el = fixture.nativeElement as HTMLElement;

    const tags = el.querySelector('.lh-history__tags')?.textContent ?? '';
    expect(tags).toContain('zawody');
  });

  it('shows the training count for the current year in the header, with correct Polish plural', () => {
    const fixture = flushFirstPage({ items: [item()], nextCursor: null }, 22);
    const el = fixture.nativeElement as HTMLElement;

    const year = new Date().getFullYear();
    expect(el.querySelector('.lh-history__sub')?.textContent?.trim()).toBe(
      `22 treningi w ${year}`,
    );
  });
});

describe('History deep link (?session=<id>, #48)', () => {
  let httpMock: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'climbing/history', component: History }]),
        MessageService,
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    httpMock.verify();
    vi.restoreAllMocks();
  });

  const flushPage = (cursor: string | null, page: SessionPage): void => {
    const req = httpMock.expectOne((r) => r.url === '/api/climbing/sessions');
    expect(req.request.params.get('cursor')).toBe(cursor);
    req.flush(page);
  };

  it('pages until the linked session is loaded, expands it and scrolls to it', async () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;

    await harness.navigateByUrl('/climbing/history?session=s2', History);
    flushPage(null, { items: [item({ id: 's1' })], nextCursor: 'c1' });
    httpMock.expectOne('/api/climbing/stats').flush({ thisYear: 2 });
    flushPage('c1', { items: [item({ id: 's2' })], nextCursor: 'c2' });
    await harness.fixture.whenStable();

    const el = harness.routeNativeElement as HTMLElement;
    const card = el.querySelector<HTMLElement>('#session-s2');
    expect(card?.classList).toContain('lh-history__card--open');
    expect(
      el
        .querySelector('#session-s1')
        ?.classList.contains('lh-history__card--open'),
    ).toBe(false);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.contexts[0]).toBe(card);
  });

  it('warns and stops paging when the feed ends without the session', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await harness.navigateByUrl('/climbing/history?session=gone', History);
    flushPage(null, { items: [item({ id: 's1' })], nextCursor: null });
    httpMock.expectOne('/api/climbing/stats').flush({ thisYear: 1 });
    await harness.fixture.whenStable();

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('gone'));
  });
});

describe('History day filter (?from=&to=, #95)', () => {
  let httpMock: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'climbing/history', component: History }]),
        MessageService,
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    httpMock.verify();
    vi.restoreAllMocks();
  });

  const expectPage = (
    range: { from: string | null; to: string | null },
    cursor: string | null = null,
  ) => {
    const req = httpMock.expectOne((r) => r.url === '/api/climbing/sessions');
    expect(req.request.params.get('from')).toBe(range.from);
    expect(req.request.params.get('to')).toBe(range.to);
    expect(req.request.params.get('cursor')).toBe(cursor);
    return req;
  };

  const element = (): HTMLElement => harness.routeNativeElement as HTMLElement;

  it('loads the filtered range from the URL and pages within it', async () => {
    await harness.navigateByUrl(
      '/climbing/history?from=2026-03-01&to=2026-03-31',
      History,
    );
    const march = { from: '2026-03-01', to: '2026-03-31' };
    expectPage(march).flush({ items: [item({ id: 's1' })], nextCursor: 'c1' });
    httpMock.expectOne('/api/climbing/stats').flush({ thisYear: 1 });
    harness.detectChanges();

    // What the infinite-scroll sentinel triggers.
    const component = harness.routeDebugElement?.componentInstance as {
      loadMore(): void;
    };
    component.loadMore();
    expectPage(march, 'c1').flush({ items: [], nextCursor: null });
  });

  it('treats a lone from as a single day', async () => {
    await harness.navigateByUrl('/climbing/history?from=2026-07-22', History);
    expectPage({ from: '2026-07-22', to: '2026-07-22' }).flush({
      items: [],
      nextCursor: null,
    });
    httpMock.expectOne('/api/climbing/stats').flush({ thisYear: 0 });
  });

  it('ignores an invalid filter with a warning and lists everything', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await harness.navigateByUrl(
      '/climbing/history?from=2026-04-01&to=2026-03-01',
      History,
    );
    expectPage({ from: null, to: null }).flush({ items: [], nextCursor: null });
    httpMock.expectOne('/api/climbing/stats').flush({ thisYear: 0 });

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('invalid day filter'),
    );
  });

  it('shows a "no sessions in this period" state that clears the filter', async () => {
    await harness.navigateByUrl(
      '/climbing/history?from=2026-03-05&to=2026-03-05',
      History,
    );
    expectPage({ from: '2026-03-05', to: '2026-03-05' }).flush({
      items: [],
      nextCursor: null,
    });
    httpMock.expectOne('/api/climbing/stats').flush({ thisYear: 0 });
    harness.detectChanges();

    const empty = element().querySelector(
      '[data-testid="history-empty-range"]',
    );
    expect(empty?.textContent).toContain('Brak sesji w okresie 5 marca 2026');
    expect(element().querySelector('[data-testid="history-empty"]')).toBeNull();

    (empty?.querySelector('button') as HTMLButtonElement).click();
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/climbing/history');
    expectPage({ from: null, to: null }).flush({ items: [], nextCursor: null });
  });

  it('a preset writes the range to the URL and restarts the feed', async () => {
    await harness.navigateByUrl('/climbing/history', History);
    expectPage({ from: null, to: null }).flush({
      items: [item({ id: 's1' })],
      nextCursor: 'c1',
    });
    httpMock.expectOne('/api/climbing/stats').flush({ thisYear: 1 });
    harness.detectChanges();

    const presets = element().querySelectorAll<HTMLButtonElement>(
      '[data-testid="history-preset"]',
    );
    expect([...presets].map((button) => button.textContent?.trim())).toEqual([
      'Ten miesiąc',
      'Ostatnie 3 miesiące',
      'Ten rok',
    ]);
    presets[2].click();
    await harness.fixture.whenStable();

    const url = TestBed.inject(Router).parseUrl(TestBed.inject(Router).url);
    const from = url.queryParams['from'];
    const to = url.queryParams['to'];
    expect(from).toMatch(/^\d{4}-01-01$/);
    expect(to).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expectPage({ from, to }).flush({ items: [], nextCursor: null });
    harness.detectChanges();

    const active = element().querySelector('.lh-history__preset--active');
    expect(active?.textContent?.trim()).toBe('Ten rok');
    expect(
      element().querySelector('[data-testid="history-clear"]'),
    ).not.toBeNull();
  });
});
