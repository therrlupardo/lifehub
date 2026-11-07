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
    httpMock.expectOne('/api/training/exercises').flush([
      {
        id: 'ex1',
        name: 'Plank',
        description: '',
        bodyParts: [],
        trainingTypes: ['stretching'],
        helpUrl: null,
      },
    ]);
    expect(result).toEqual([
      {
        id: 'ex1',
        name: 'Plank',
        description: '',
        bodyParts: [],
        trainingTypes: ['stretching'],
        helpUrl: null,
      },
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

  it('fetches the streak over every training type', () => {
    let result: unknown;
    service.streak().subscribe((view) => (result = view));

    const req = httpMock.expectOne(
      (request) =>
        request.url === '/api/training/streak' && !request.params.has('type'),
    );
    expect(req.request.method).toBe('GET');
    const view = {
      type: null,
      current: 3,
      longest: 5,
      doneToday: true,
      lastQualifiedDay: '2026-05-10',
    };
    req.flush(view);
    expect(result).toEqual(view);
  });

  it('filters exercises by name, body part and routine type', () => {
    service
      .listExercises({ search: ' kot ', bodyPart: 'back', type: 'stretching' })
      .subscribe();
    const req = httpMock.expectOne(
      (request) =>
        request.url === '/api/training/exercises' &&
        request.params.get('search') === 'kot' &&
        request.params.get('bodyPart') === 'back' &&
        request.params.get('type') === 'stretching',
    );
    req.flush([]);
  });

  it('leaves empty exercise filters out of the query', () => {
    service.listExercises({ search: '  ', bodyPart: null }).subscribe();
    const req = httpMock.expectOne('/api/training/exercises');
    expect(req.request.params.keys()).toEqual([]);
    req.flush([]);
  });

  it('creates, replaces and deletes routines', () => {
    const request = {
      name: 'Nowy',
      type: 'strength' as const,
      items: [
        {
          exerciseId: 'ex1',
          sets: 3,
          durationS: null,
          reps: 10,
          restS: 60,
          loadKg: null,
        },
      ],
    };
    service.createRoutine(request).subscribe();
    const create = httpMock.expectOne('/api/training/routines');
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual(request);
    create.flush(ROUTINE);

    service.replaceRoutine('r1', request).subscribe();
    const replace = httpMock.expectOne('/api/training/routines/r1');
    expect(replace.request.method).toBe('PUT');
    replace.flush(ROUTINE);

    service.deleteRoutine('r1').subscribe();
    const remove = httpMock.expectOne('/api/training/routines/r1');
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('creates and patches exercises', () => {
    service
      .createExercise({ name: 'Wall angel', trainingTypes: ['strength'] })
      .subscribe();
    const create = httpMock.expectOne('/api/training/exercises');
    expect(create.request.method).toBe('POST');
    create.flush({});

    service.updateExercise('ex1', { helpUrl: null }).subscribe();
    const patch = httpMock.expectOne('/api/training/exercises/ex1');
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ helpUrl: null });
    patch.flush({});
  });
});
