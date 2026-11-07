import { BadRequestException } from '@nestjs/common';
import {
  CreateSessionDto,
  parseTrainingTypeQuery,
  UpdateSessionDto,
  validateCreateSession,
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
