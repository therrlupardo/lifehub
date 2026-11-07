import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { TrainingStreakView } from '@lifehub/domain';
import { StreakTile } from './streak-tile';

const makeStreak = (
  overrides: Partial<TrainingStreakView> = {},
): TrainingStreakView => ({
  type: null,
  current: 37,
  longest: 52,
  doneToday: false,
  lastQualifiedDay: '2026-11-06',
  ...overrides,
});

describe('StreakTile', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StreakTile],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function text(fixture: ComponentFixture<StreakTile>, testid: string) {
    return (
      (fixture.nativeElement as HTMLElement).querySelector(
        `[data-testid="${testid}"]`,
      )?.textContent ?? null
    );
  }

  async function render(
    respond: (request: TestRequest) => void,
  ): Promise<ComponentFixture<StreakTile>> {
    const fixture = TestBed.createComponent(StreakTile);
    TestBed.tick();
    const request = httpMock.expectOne(
      (candidate) =>
        candidate.url === '/api/training/streak' &&
        !candidate.params.has('type'),
    );
    respond(request);
    await fixture.whenStable();
    TestBed.tick();
    return fixture;
  }

  it('shows the home-training streak and the record, without attendance', async () => {
    const fixture = await render((request) => request.flush(makeStreak()));

    expect(text(fixture, 'streak-tile')).toContain('Streak: trening w domu');
    expect(text(fixture, 'streak-current')).toContain('37 dni');
    const stats = text(fixture, 'streak-stats') ?? '';
    expect(stats.trim()).toBe('Rekord: 52 dni');
    expect(text(fixture, 'streak-tile')).not.toContain('Frekwencja');
  });

  it('asks to train today while the streak is still alive', async () => {
    const fixture = await render((request) => request.flush(makeStreak()));

    expect(text(fixture, 'streak-today')).toContain('utrzymać serię');
  });

  it('confirms a done day', async () => {
    const fixture = await render((request) =>
      request.flush(makeStreak({ current: 1, doneToday: true })),
    );

    expect(text(fixture, 'streak-current')).toContain('1 dzień');
    expect(text(fixture, 'streak-today')).toContain('Dziś zaliczone');
  });

  it('invites to start a new streak after a missed day', async () => {
    const fixture = await render((request) =>
      request.flush(makeStreak({ current: 0 })),
    );

    expect(text(fixture, 'streak-today')).toContain('nową serię');
  });

  it('shows an error state when the request fails', async () => {
    const fixture = await render((request) =>
      request.flush('boom', { status: 500, statusText: 'Server Error' }),
    );

    expect(text(fixture, 'streak-error')).toContain('Nie udało się');
  });
});
