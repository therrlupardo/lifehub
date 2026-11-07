import { BadRequestException } from '@nestjs/common';
import {
  CreateSessionDto,
  parseBodyPartQuery,
  parseTrainingTypeQuery,
  RoutineRequestDto,
  UpdateSessionDto,
  validateCreateExercise,
  validateCreateSession,
  validateRoutineRequest,
  validateUpdateExercise,
  validateUpdateSession,
} from './training.dto';

const createDto = (over: Partial<CreateSessionDto> = {}): CreateSessionDto => ({
  routineId: 'routine1',
  startedAt: '2026-08-02T18:30:00+02:00',
  ...over,
});

describe('validateCreateSession', () => {
  it('accepts a well-formed request', () => {
    expect(() => validateCreateSession(createDto())).not.toThrow();
  });

  it('rejects a missing routineId', () => {
    expect(() => validateCreateSession(createDto({ routineId: '' }))).toThrow(
      BadRequestException,
    );
  });

  it('rejects a blank routineId', () => {
    expect(() =>
      validateCreateSession(createDto({ routineId: '   ' })),
    ).toThrow(BadRequestException);
  });

  it('rejects an invalid startedAt', () => {
    expect(() =>
      validateCreateSession(createDto({ startedAt: 'not-a-date' })),
    ).toThrow(BadRequestException);
  });
});

describe('validateUpdateSession', () => {
  it('accepts itemsDone only', () => {
    expect(() =>
      validateUpdateSession({ itemsDone: ['a', 'b'] }),
    ).not.toThrow();
  });

  it('accepts notes only', () => {
    expect(() => validateUpdateSession({ notes: 'felt good' })).not.toThrow();
  });

  it('accepts both fields', () => {
    expect(() =>
      validateUpdateSession({ itemsDone: ['a'], notes: 'ok' }),
    ).not.toThrow();
  });

  it('rejects an empty body', () => {
    expect(() => validateUpdateSession({})).toThrow(BadRequestException);
  });

  it('rejects a non-array itemsDone', () => {
    const dto = { itemsDone: 'a,b' } as unknown as UpdateSessionDto;
    expect(() => validateUpdateSession(dto)).toThrow(BadRequestException);
  });

  it('rejects an itemsDone array with non-string entries', () => {
    const dto = { itemsDone: ['a', 2] } as unknown as UpdateSessionDto;
    expect(() => validateUpdateSession(dto)).toThrow(BadRequestException);
  });

  it('rejects a non-string notes', () => {
    const dto = { notes: 5 } as unknown as UpdateSessionDto;
    expect(() => validateUpdateSession(dto)).toThrow(BadRequestException);
  });
});

describe('parseTrainingTypeQuery', () => {
  it('means every type when absent or empty', () => {
    expect(parseTrainingTypeQuery(undefined)).toBeUndefined();
    expect(parseTrainingTypeQuery('')).toBeUndefined();
  });

  it('accepts every training type', () => {
    expect(parseTrainingTypeQuery('hangboard')).toBe('hangboard');
  });

  it('rejects an unknown type', () => {
    expect(() => parseTrainingTypeQuery('yoga')).toThrow(BadRequestException);
  });
});

const routineDto = (
  over: Partial<RoutineRequestDto> = {},
): RoutineRequestDto => ({
  name: 'Wieczorne rozciąganie',
  type: 'stretching',
  items: [
    {
      exerciseId: 'e1',
      sets: 2,
      durationS: 45,
      reps: null,
      restS: 15,
      loadKg: null,
    },
  ],
  ...over,
});

type RoutineItemOverride = Partial<RoutineRequestDto['items'][number]>;

const withItem = (over: RoutineItemOverride): RoutineRequestDto => {
  const base = routineDto();
  return { ...base, items: [{ ...base.items[0], ...over }] };
};

describe('validateRoutineRequest', () => {
  it('accepts a well-formed timed or rep-based routine', () => {
    expect(() => validateRoutineRequest(routineDto())).not.toThrow();
    expect(() =>
      validateRoutineRequest(
        withItem({ durationS: null, reps: 8, loadKg: -10, id: 'i1' }),
      ),
    ).not.toThrow();
  });

  it.each([
    ['a blank name', routineDto({ name: '  ' })],
    ['a too long name', routineDto({ name: 'x'.repeat(101) })],
    ['an unknown type', routineDto({ type: 'yoga' as never })],
    ['no items', routineDto({ items: [] })],
    ['a missing exercise', withItem({ exerciseId: '' })],
    ['zero sets', withItem({ sets: 0 })],
    ['fractional sets', withItem({ sets: 1.5 })],
    ['both duration and reps', withItem({ reps: 8 })],
    ['neither duration nor reps', withItem({ durationS: null })],
    ['a negative rest', withItem({ restS: -1 })],
    ['a non-numeric load', withItem({ loadKg: '5' as never })],
  ])('rejects %s', (_label, dto) => {
    expect(() => validateRoutineRequest(dto)).toThrow(BadRequestException);
  });

  it('rejects duplicate item ids', () => {
    const base = routineDto();
    const item = { ...base.items[0], id: 'i1' };
    expect(() =>
      validateRoutineRequest({ ...base, items: [item, item] }),
    ).toThrow(BadRequestException);
  });
});

describe('validateCreateExercise / validateUpdateExercise', () => {
  const stretching = { trainingTypes: ['stretching' as const] };

  it('accepts a name and type with optional description, body parts and http(s) link', () => {
    expect(() =>
      validateCreateExercise({ name: 'Wall angel', ...stretching }),
    ).not.toThrow();
    expect(() =>
      validateCreateExercise({
        name: 'Wall angel',
        description: 'Plecy przy ścianie.',
        helpUrl: 'https://www.youtube.com/watch?v=abc',
        bodyParts: ['shoulders', 'back'],
        trainingTypes: ['stretching', 'strength'],
      }),
    ).not.toThrow();
  });

  it('accepts a blank or null link (clears it)', () => {
    expect(() => validateUpdateExercise({ helpUrl: '' })).not.toThrow();
    expect(() => validateUpdateExercise({ helpUrl: null })).not.toThrow();
  });

  it('accepts a tags-only patch, empty body parts included', () => {
    expect(() => validateUpdateExercise({ bodyParts: [] })).not.toThrow();
    expect(() =>
      validateUpdateExercise({ trainingTypes: ['hangboard'] }),
    ).not.toThrow();
  });

  it('rejects a missing name and a non-http link', () => {
    expect(() => validateCreateExercise({ name: ' ', ...stretching })).toThrow(
      BadRequestException,
    );
    expect(() =>
      validateCreateExercise({
        name: 'X',
        helpUrl: 'javascript:alert(1)',
        ...stretching,
      }),
    ).toThrow(BadRequestException);
  });

  it.each([
    ['no training type', { name: 'X' }],
    ['an empty training type list', { name: 'X', trainingTypes: [] }],
    ['an unknown training type', { name: 'X', trainingTypes: ['yoga'] }],
    [
      'a repeated training type',
      { name: 'X', trainingTypes: ['strength', 'strength'] },
    ],
    [
      'an unknown body part',
      { name: 'X', bodyParts: ['spleen'], ...stretching },
    ],
    ['body parts that are not an array', { name: 'X', bodyParts: 'back' }],
  ])('rejects %s', (_label, dto) => {
    expect(() =>
      validateCreateExercise(
        dto as Parameters<typeof validateCreateExercise>[0],
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects an empty patch', () => {
    expect(() => validateUpdateExercise({})).toThrow(BadRequestException);
  });
});

describe('parseBodyPartQuery', () => {
  it('passes a known key, treats absent / empty as every body part', () => {
    expect(parseBodyPartQuery('calves')).toBe('calves');
    expect(parseBodyPartQuery(undefined)).toBeUndefined();
    expect(parseBodyPartQuery('')).toBeUndefined();
  });

  it('rejects an unknown key', () => {
    expect(() => parseBodyPartQuery('Łydki')).toThrow(BadRequestException);
  });
});
