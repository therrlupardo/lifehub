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
  type: 'stretching',
  current: 37,
  longest: 52,
  doneToday: false,
  lastQualifiedDay: '2026-11-06',
  attendance: { year: 2026, qualifiedDays: 270, elapsedDays: 310, ratio: 0.87 },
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
        candidate.params.get('type') === 'stretching',
    );
    respond(request);
    await fixture.whenStable();
    TestBed.tick();
    return fixture;
  }

  it('shows the current streak, the record and this year’s attendance', async () => {
    const fixture = await render((request) => request.flush(makeStreak()));

    expect(text(fixture, 'streak-current')).toContain('37 dni');
    const stats = text(fixture, 'streak-stats') ?? '';
    expect(stats).toContain('Rekord: 52 dni');
    expect(stats).toContain('Frekwencja 2026: 87% · 270/310 dni');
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

  it('shows no percent before the first counted day of the year', async () => {
    const fixture = await render((request) =>
      request.flush(
        makeStreak({
          current: 0,
          attendance: {
            year: 2027,
            qualifiedDays: 0,
            elapsedDays: 0,
            ratio: null,
          },
        }),
      ),
    );

    expect(text(fixture, 'streak-today')).toContain('nową serię');
    expect(text(fixture, 'streak-stats')).toContain(
      'Frekwencja 2027: — · 0/0 dni',
    );
  });

  it('shows an error state when the request fails', async () => {
    const fixture = await render((request) =>
      request.flush('boom', { status: 500, statusText: 'Server Error' }),
    );

    expect(text(fixture, 'streak-error')).toContain('Nie udało się');
  });
});
