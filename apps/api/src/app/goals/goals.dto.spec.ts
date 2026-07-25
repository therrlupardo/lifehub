import { BadRequestException } from '@nestjs/common';
import { CreateGoalDto, validateCreateGoal } from './goals.dto';

const validGoal: CreateGoalDto = {
  name: 'Bieg',
  year: 2026,
  sourceKey: 'manual',
  shape: 'CUMULATIVE',
  comparator: 'GTE',
  targetKind: 'FIXED',
  targetValue: 100,
};

describe('validateCreateGoal', () => {
  it('akceptuje poprawny cel', () => {
    expect(() => validateCreateGoal(validGoal)).not.toThrow();
  });

  it('odrzuca nieznany shape', () => {
    expect(() =>
      validateCreateGoal({ ...validGoal, shape: 'WEEKLY' as CreateGoalDto['shape'] }),
    ).toThrow(BadRequestException);
  });

  it('odrzuca nieznany comparator', () => {
    expect(() =>
      validateCreateGoal({ ...validGoal, comparator: 'EQ' as CreateGoalDto['comparator'] }),
    ).toThrow(BadRequestException);
  });

  it('odrzuca nieznany targetKind', () => {
    expect(() =>
      validateCreateGoal({ ...validGoal, targetKind: 'WEEKLY' as CreateGoalDto['targetKind'] }),
    ).toThrow(BadRequestException);
  });
});
