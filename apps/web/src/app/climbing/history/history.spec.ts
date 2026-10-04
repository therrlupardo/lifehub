import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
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

  it('renders a combined session with a badge and one mini-summary per block (#67)', () => {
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

    expect(
      el.querySelector('[data-testid="combo-badge"]')?.textContent?.trim(),
    ).toBe('Boulder + lina');
    expect(el.querySelector('.lh-history__tags')?.textContent).toContain(
      'Murall · Francuska',
    );
    expect(el.querySelector('.lh-history__stat')?.textContent).toContain('14');
    const boulder = el.querySelector('[data-testid="mini-BOULDER"]');
    const rope = el.querySelector('[data-testid="mini-ROPE"]');
    expect(boulder?.textContent).toMatch(/9\s*· szczyt\s*6/);
    expect(rope?.textContent).toMatch(/5\s*· szczyt\s*6b/);
    expect(el.querySelectorAll('.lh-history__bar').length).toBe(6);

    // Expanded: one labelled histogram per block, shared time/kcal once.
    el.querySelector<HTMLButtonElement>('.lh-history__row')?.click();
    fixture.detectChanges();
    const heads = [...el.querySelectorAll('.lh-history__hist-head')].map((h) =>
      h.textContent?.replace(/\s+/g, ' ').trim(),
    );
    expect(heads).toEqual([
      'Boulder · Murall · 9 przejść',
      'Lina · Francuska · 5 przejść',
    ]);
    expect(el.querySelectorAll('.lh-history__facts').length).toBe(1);
  });

  it('labels a single-discipline session without a badge', () => {
    const fixture = flushFirstPage({ items: [item()], nextCursor: null });
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('[data-testid="combo-badge"]')).toBeNull();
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
