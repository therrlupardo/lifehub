import { BODY_PARTS, isBodyPart } from './body-parts';
import { isExerciseForTrainingType } from './types';

describe('BODY_PARTS', () => {
  it('has unique keys and Polish labels', () => {
    const keys = BODY_PARTS.map((part) => part.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(BODY_PARTS.every((part) => part.label.trim() !== '')).toBe(true);
  });
});

describe('isBodyPart', () => {
  it('accepts every known key', () => {
    expect(BODY_PARTS.every((part) => isBodyPart(part.key))).toBe(true);
  });

  it('rejects anything else', () => {
    expect(isBodyPart('Plecy')).toBe(false);
    expect(isBodyPart('')).toBe(false);
    expect(isBodyPart(undefined)).toBe(false);
  });
});

describe('isExerciseForTrainingType', () => {
  it('matches only the listed routine types', () => {
    const exercise = {
      trainingTypes: ['hangboard' as const, 'strength' as const],
    };
    expect(isExerciseForTrainingType(exercise, 'hangboard')).toBe(true);
    expect(isExerciseForTrainingType(exercise, 'strength')).toBe(true);
    expect(isExerciseForTrainingType(exercise, 'stretching')).toBe(false);
  });
});
