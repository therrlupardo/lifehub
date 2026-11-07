import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RoutineDto, TrainingService } from './training.service';

const ROUTINE: RoutineDto = {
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
      exercise: { id: 'ex1', name: 'Kot-krowa', description: '', media: [] },
    },
  ],
};

describe('TrainingService', () => {
  let service: TrainingService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(TrainingService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('lists exercises', () => {
    let result: unknown;
    service.listExercises().subscribe((r) => (result = r));
    httpMock
      .expectOne('/api/training/exercises')
      .flush([{ id: 'ex1', name: 'Plank', description: '', media: [] }]);
    expect(result).toEqual([
      { id: 'ex1', name: 'Plank', description: '', media: [] },
    ]);
  });

  it('lists routines', () => {
    let result: RoutineDto[] | undefined;
    service.listRoutines().subscribe((r) => (result = r));
    httpMock.expectOne('/api/training/routines').flush([ROUTINE]);
    expect(result).toEqual([ROUTINE]);
  });

  it('gets a single routine by id', () => {
    let result: RoutineDto | undefined;
    service.getRoutine('r1').subscribe((r) => (result = r));
    httpMock.expectOne('/api/training/routines/r1').flush(ROUTINE);
    expect(result).toEqual(ROUTINE);
  });

  it('starts a session, sending an ISO date and parsing the response back to a Date', () => {
    let result: import('./training.service').TrainingSessionDto | undefined;
    const startedAt = new Date('2026-08-02T18:00:00.000Z');
    service
      .startSession({ routineId: 'r1', startedAt })
      .subscribe((r) => (result = r));

    const req = httpMock.expectOne('/api/training/sessions');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      routineId: 'r1',
      startedAt: startedAt.toISOString(),
    });
    req.flush({
      id: 's1',
      routineId: 'r1',
      startedAt: startedAt.toISOString(),
      itemsDone: [],
      notes: null,
      complete: false,
    });

    expect(result?.startedAt).toEqual(startedAt);
    expect(result?.startedAt instanceof Date).toBe(true);
    expect(result?.complete).toBe(false);
  });

  it('patches a session with the given itemsDone/notes', () => {
    let result: import('./training.service').TrainingSessionDto | undefined;
    service
      .updateSession('s1', { itemsDone: ['i1'], notes: 'felt good' })
      .subscribe((r) => (result = r));

    const req = httpMock.expectOne('/api/training/sessions/s1');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ itemsDone: ['i1'], notes: 'felt good' });
    req.flush({
      id: 's1',
      routineId: 'r1',
      startedAt: '2026-08-02T18:00:00.000Z',
      itemsDone: ['i1'],
      notes: 'felt good',
      complete: true,
    });

    expect(result?.itemsDone).toEqual(['i1']);
    expect(result?.complete).toBe(true);
  });

  it('fetches the streak of a training type', () => {
    let result: unknown;
    service.streak('stretching').subscribe((view) => (result = view));

    const req = httpMock.expectOne(
      (request) =>
        request.url === '/api/training/streak' &&
        request.params.get('type') === 'stretching',
    );
    expect(req.request.method).toBe('GET');
    const view = {
      type: 'stretching',
      current: 3,
      longest: 5,
      doneToday: true,
      lastQualifiedDay: '2026-05-10',
      attendance: { year: 2026, qualifiedDays: 3, elapsedDays: 4, ratio: 0.75 },
    };
    req.flush(view);
    expect(result).toEqual(view);
  });
});
