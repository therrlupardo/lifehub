import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { TrainingStreakView } from '@lifehub/domain';
import { RoutineDto } from '../training.service';
import { RoutineList } from './routine-list';

const ROUTINES: RoutineDto[] = [
  {
    id: 'r1',
    name: 'Wieczorne rozciąganie',
    type: 'stretching',
    items: [
      {
        id: 'i1',
        order: 0,
        sets: 2,
        durationS: 45,
        reps: null,
        restS: 15,
        loadKg: null,
        exercise: {
          id: 'ex1',
          name: 'Kot-krowa',
          description: '',
          bodyParts: [],
          trainingTypes: ['stretching'],
          helpUrl: null,
        },
      },
    ],
  },
  { id: 'r2', name: 'Siła — nogi', type: 'strength', items: [] },
];

const STREAK: TrainingStreakView = {
  type: null,
  current: 4,
  longest: 9,
  doneToday: false,
  lastQualifiedDay: '2026-05-09',
};

describe('RoutineList', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RoutineList],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function el(fixture: ComponentFixture<RoutineList>, testid: string) {
    return (fixture.nativeElement as HTMLElement).querySelector(
      `[data-testid="${testid}"]`,
    );
  }

  async function load(
    fixture: ComponentFixture<RoutineList>,
    respond: (req: TestRequest) => void,
  ): Promise<void> {
    TestBed.tick();
    respond(httpMock.expectOne('/api/training/routines'));
    // The streak tile on top loads on its own.
    httpMock
      .expectOne((request) => request.url === '/api/training/streak')
      .flush(STREAK);
    await fixture.whenStable();
    TestBed.tick();
  }

  it('renders a card per routine with the exercise/set/minute summary', async () => {
    const fixture = TestBed.createComponent(RoutineList);
    await load(fixture, (req) => req.flush(ROUTINES));

    const card = el(fixture, 'routine-card-r1');
    expect(card).toBeTruthy();
    expect(card?.textContent).toContain('Wieczorne rozciąganie');
    expect(card?.textContent).toContain('Rozciąganie');
    // 2 sets * (45s + 15s) = 120s = 2min
    expect(card?.textContent).toContain('1 ćwiczenie, 2 serie, ~2 minuty');
  });

  it('shows the home-training streak above the routines', async () => {
    const fixture = TestBed.createComponent(RoutineList);
    await load(fixture, (req) => req.flush(ROUTINES));

    expect(el(fixture, 'streak-current')?.textContent).toContain('4 dni');
  });

  it('shows an empty state when there are no routines', async () => {
    const fixture = TestBed.createComponent(RoutineList);
    await load(fixture, (req) => req.flush([]));

    expect(el(fixture, 'routines-empty')).toBeTruthy();
  });

  it('shows an error state when the request fails', async () => {
    const fixture = TestBed.createComponent(RoutineList);
    await load(fixture, (req) =>
      req.flush('boom', { status: 500, statusText: 'Server Error' }),
    );

    expect(el(fixture, 'routines-error')).toBeTruthy();
  });

  it('filters routines by name, ignoring case and diacritics', async () => {
    const fixture = TestBed.createComponent(RoutineList);
    await load(fixture, (req) => req.flush(ROUTINES));

    const input = el(fixture, 'routine-search') as HTMLInputElement;
    input.value = 'ROZCIAGANIE';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(el(fixture, 'routine-card-r1')).toBeTruthy();
    expect(el(fixture, 'routine-card-r2')).toBeFalsy();

    input.value = 'joga';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(el(fixture, 'routines-no-match')?.textContent).toContain('joga');
  });

  it('links to the editor for a new routine and for each routine', async () => {
    const fixture = TestBed.createComponent(RoutineList);
    await load(fixture, (req) => req.flush(ROUTINES));

    expect(el(fixture, 'new-routine')?.getAttribute('href')).toBe(
      '/training/routines/new',
    );
    expect(el(fixture, 'routine-edit-r1')?.getAttribute('href')).toBe(
      '/training/routines/r1/edit',
    );
  });
});
