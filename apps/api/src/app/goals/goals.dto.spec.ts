import { BadRequestException } from '@nestjs/common';
import { CreateGoalDto, validateCreateGoal } from './goals.dto';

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
    expect(() => validateCreateGoal(validGoal)).not.toThrow();
  });

  it('rejects an unknown shape', () => {
    expect(() =>
      validateCreateGoal({
        ...validGoal,
        shape: 'WEEKLY' as CreateGoalDto['shape'],
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects an unknown comparator', () => {
    expect(() =>
      validateCreateGoal({
        ...validGoal,
        comparator: 'EQ' as CreateGoalDto['comparator'],
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects an unknown targetKind', () => {
    expect(() =>
      validateCreateGoal({
        ...validGoal,
        targetKind: 'WEEKLY' as CreateGoalDto['targetKind'],
      }),
    ).toThrow(BadRequestException);
  });
});
