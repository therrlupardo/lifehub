import { BadRequestException } from '@nestjs/common';
import {
  assertShapeMatchesSource,
  assertSourceParams,
  type CreateGoalDto,
  type UpdateGoalDto,
  validateCreateGoal,
  validateUpdateGoal,
} from './goals.dto';

const NOW = new Date('2026-06-01T10:00:00Z');

const validGoal: CreateGoalDto = {
  name: 'Run',
  year: 2026,
  sourceKey: 'manual',
  shape: 'CUMULATIVE',
  comparator: 'GTE',
  targetKind: 'FIXED',
  targetValue: 100,
};

describe('validateCreateGoal', () => {
  it('accepts a valid goal', () => {
    expect(() => validateCreateGoal(validGoal, NOW)).not.toThrow();
  });

  it('rejects an unknown shape', () => {
    expect(() =>
      validateCreateGoal(
        { ...validGoal, shape: 'WEEKLY' as CreateGoalDto['shape'] },
        NOW,
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects an unknown comparator', () => {
    expect(() =>
      validateCreateGoal(
        { ...validGoal, comparator: 'EQ' as CreateGoalDto['comparator'] },
        NOW,
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects an unknown targetKind', () => {
    expect(() =>
      validateCreateGoal(
        { ...validGoal, targetKind: 'WEEKLY' as CreateGoalDto['targetKind'] },
        NOW,
      ),
    ).toThrow(BadRequestException);
  });

  describe('year rule', () => {
    it('accepts the current and the next year', () => {
      expect(() =>
        validateCreateGoal({ ...validGoal, year: 2026 }, NOW),
      ).not.toThrow();
      expect(() =>
        validateCreateGoal({ ...validGoal, year: 2027 }, NOW),
      ).not.toThrow();
    });

    it('rejects a past or a far-future year', () => {
      expect(() =>
        validateCreateGoal({ ...validGoal, year: 2025 }, NOW),
      ).toThrow(BadRequestException);
      expect(() =>
        validateCreateGoal({ ...validGoal, year: 2028 }, NOW),
      ).toThrow(BadRequestException);
    });

    it('judges the year in Polish time (New Year’s night in Warsaw)', () => {
      // 23:30 UTC on 31 Dec 2026 is already 1 Jan 2027 in Warsaw.
      const newYearsNight = new Date('2026-12-31T23:30:00Z');
      expect(() =>
        validateCreateGoal({ ...validGoal, year: 2026 }, newYearsNight),
      ).toThrow(BadRequestException);
      expect(() =>
        validateCreateGoal({ ...validGoal, year: 2028 }, newYearsNight),
      ).not.toThrow();
    });
  });

  describe('shape rule', () => {
    it.each([
      ['climbing.sessions', 'THRESHOLD'],
      ['climbing.ascents', 'THRESHOLD'],
      ['climbing.maxGrade', 'CUMULATIVE'],
      ['training.qualifiedDays', 'THRESHOLD'],
    ] as const)('rejects %s with shape %s', (sourceKey, shape) => {
      expect(() =>
        validateCreateGoal({ ...validGoal, sourceKey, shape }, NOW),
      ).toThrow(BadRequestException);
    });

    it.each([
      ['climbing.sessions', 'CUMULATIVE'],
      ['climbing.ascents', 'CUMULATIVE'],
      ['climbing.maxGrade', 'THRESHOLD'],
      ['manual', 'CUMULATIVE'],
      ['manual', 'THRESHOLD'],
      ['training.qualifiedDays', 'CUMULATIVE'],
    ] as const)('accepts %s with shape %s', (sourceKey, shape) => {
      expect(() =>
        validateCreateGoal({ ...validGoal, sourceKey, shape }, NOW),
      ).not.toThrow();
    });
  });

  describe('attendance goal (CALENDAR)', () => {
    const attendanceGoal: CreateGoalDto = {
      name: 'Rozciąganie 95%',
      year: 2026,
      sourceKey: 'training.qualifiedDays',
      params: { type: 'stretching' },
      shape: 'CUMULATIVE',
      comparator: 'GTE',
      targetKind: 'CALENDAR',
      targetFactor: 0.95,
    };

    it('accepts a 95% attendance goal', () => {
      expect(() => validateCreateGoal(attendanceGoal, NOW)).not.toThrow();
    });

    it('accepts an attendance goal over every training type (no type)', () => {
      expect(() =>
        validateCreateGoal({ ...attendanceGoal, params: {} }, NOW),
      ).not.toThrow();
    });

    it.each([0, -0.5, 1.5, Number.NaN])(
      'rejects targetFactor %s outside (0, 1]',
      (targetFactor) => {
        expect(() =>
          validateCreateGoal({ ...attendanceGoal, targetFactor }, NOW),
        ).toThrow(BadRequestException);
      },
    );

    it('rejects a missing targetFactor', () => {
      expect(() =>
        validateCreateGoal({ ...attendanceGoal, targetFactor: undefined }, NOW),
      ).toThrow(BadRequestException);
    });

    it('rejects an unknown training type', () => {
      expect(() =>
        validateCreateGoal(
          { ...attendanceGoal, params: { type: 'yoga' } },
          NOW,
        ),
      ).toThrow(BadRequestException);
    });
  });
});

describe('assertSourceParams', () => {
  it('accepts a training goal without a type (defaults to stretching)', () => {
    expect(() =>
      assertSourceParams('training.qualifiedDays', {}),
    ).not.toThrow();
  });

  it('ignores params of other sources', () => {
    expect(() => assertSourceParams('manual', { type: 'yoga' })).not.toThrow();
  });
});

describe('assertShapeMatchesSource', () => {
  it('rejects an unknown source', () => {
    expect(() => assertShapeMatchesSource('xxx', 'CUMULATIVE')).toThrow(
      BadRequestException,
    );
  });
});

describe('validateUpdateGoal', () => {
  it('accepts a partial update of editable fields', () => {
    expect(() =>
      validateUpdateGoal({ name: 'New', targetValue: 50, shape: 'THRESHOLD' }),
    ).not.toThrow();
  });

  it.each(['sourceKey', 'year'])('rejects %s in the body', (field) => {
    expect(() =>
      validateUpdateGoal({ [field]: 'x' } as unknown as UpdateGoalDto),
    ).toThrow(BadRequestException);
  });

  it('rejects an unknown field', () => {
    expect(() =>
      validateUpdateGoal({
        targetKind: 'CALENDAR',
      } as unknown as UpdateGoalDto),
    ).toThrow(BadRequestException);
  });

  it('rejects an empty name and a non-finite target', () => {
    expect(() => validateUpdateGoal({ name: '  ' })).toThrow(
      BadRequestException,
    );
    expect(() => validateUpdateGoal({ targetValue: Number.NaN })).toThrow(
      BadRequestException,
    );
  });

  it('accepts a targetFactor in (0, 1] and rejects one outside', () => {
    expect(() => validateUpdateGoal({ targetFactor: 0.9 })).not.toThrow();
    expect(() => validateUpdateGoal({ targetFactor: 95 })).toThrow(
      BadRequestException,
    );
  });
});
