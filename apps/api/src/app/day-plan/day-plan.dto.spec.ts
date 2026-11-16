import { BadRequestException } from '@nestjs/common';
import {
  type CreateRecurringTaskDto,
  validateCreateRecurringTask,
  validateCreateTask,
  validateDay,
  validateDayRange,
  validateReorderTasks,
  validateUpdateRecurringTask,
  validateUpdateTask,
} from './day-plan.dto';

const validTemplate: CreateRecurringTaskDto = {
  title: 'Rozciąganie',
  rhythm: { type: 'monthDays', days: [1, 'last'] },
};

describe('validateDay / validateDayRange', () => {
  it('accepts existing calendar days and ranges up to 62 days', () => {
    expect(() => validateDay('2028-02-29')).not.toThrow();
    expect(() => validateDayRange('2026-11-01', '2026-11-01')).not.toThrow();
    expect(() => validateDayRange('2026-11-01', '2027-01-01')).not.toThrow();
  });

  it.each([['2026-02-29'], ['2026-11-1'], ['jutro'], [undefined]])(
    'rejects the day %s',
    (day) => {
      expect(() => validateDay(day)).toThrow(BadRequestException);
    },
  );

  it('rejects reversed, over-long or incomplete ranges', () => {
    expect(() => validateDayRange('2026-11-02', '2026-11-01')).toThrow(
      BadRequestException,
    );
    expect(() => validateDayRange('2026-11-01', '2027-01-02')).toThrow(
      BadRequestException,
    );
    expect(() => validateDayRange('2026-11-01', undefined)).toThrow(
      BadRequestException,
    );
  });
});

describe('task bodies', () => {
  it('accepts a title with an optional note', () => {
    expect(() => validateCreateTask({ title: 'Kupić mleko' })).not.toThrow();
    expect(() =>
      validateCreateTask({ title: 'Kupić mleko', note: null }),
    ).not.toThrow();
    expect(() => validateUpdateTask({ status: 'skipped' })).not.toThrow();
  });

  it('accepts an Odwołanie to a routine, or null to drop it', () => {
    expect(() =>
      validateCreateTask({
        title: 'Rozciąganie wieczorne',
        ref: { kind: 'routine', id: 'stretch' },
      }),
    ).not.toThrow();
    expect(() => validateUpdateTask({ ref: null })).not.toThrow();
  });

  it.each<[string, unknown]>([
    ['an unknown kind', { kind: 'finance', id: 'x' }],
    ['a missing id', { kind: 'routine' }],
    ['an empty id', { kind: 'routine', id: '' }],
    ['an extra field', { kind: 'routine', id: 'x', title: 'y' }],
    ['a bare id', 'stretch'],
  ])('rejects an Odwołanie with %s', (_label, ref) => {
    expect(() => validateCreateTask({ title: 'a', ref } as never)).toThrow(
      BadRequestException,
    );
    expect(() => validateUpdateTask({ ref } as never)).toThrow(
      BadRequestException,
    );
    expect(() =>
      validateCreateRecurringTask({ ...validTemplate, ref } as never),
    ).toThrow(BadRequestException);
  });

  it.each<[string, unknown]>([
    ['a blank title', { title: '  ' }],
    ['an over-long title', { title: 'x'.repeat(201) }],
    ['a numeric note', { title: 'a', note: 5 }],
    ['an unknown field', { title: 'a', status: 'done' }],
    ['an array', ['a']],
  ])('rejects creating with %s', (_label, body) => {
    expect(() => validateCreateTask(body as never)).toThrow(
      BadRequestException,
    );
  });

  it.each<[string, unknown]>([
    ['an empty PATCH', {}],
    ['an unknown status', { status: 'pending' }],
    ['a recurring task id', { recurringTaskId: 'tpl-1' }],
  ])('rejects updating with %s', (_label, body) => {
    expect(() => validateUpdateTask(body as never)).toThrow(
      BadRequestException,
    );
  });

  it('accepts only distinct ids as a new order', () => {
    expect(() => validateReorderTasks({ taskIds: ['a', 'b'] })).not.toThrow();
    expect(() => validateReorderTasks({ taskIds: [] })).not.toThrow();
    expect(() => validateReorderTasks({ taskIds: ['a', 'a'] })).toThrow(
      BadRequestException,
    );
    expect(() =>
      validateReorderTasks({ taskIds: [1] } as unknown as {
        taskIds: string[];
      }),
    ).toThrow(BadRequestException);
  });
});

describe('recurring task bodies', () => {
  it('accepts a template with a Rytm', () => {
    expect(() => validateCreateRecurringTask(validTemplate)).not.toThrow();
    expect(() =>
      validateCreateRecurringTask({ ...validTemplate, active: false }),
    ).not.toThrow();
    expect(() =>
      validateUpdateRecurringTask({ rhythm: { type: 'daily' } }),
    ).not.toThrow();
    expect(() =>
      validateUpdateRecurringTask({ ref: { kind: 'routine', id: 'stretch' } }),
    ).not.toThrow();
  });

  it.each<[string, Record<string, unknown>]>([
    ['a missing Rytm', { rhythm: undefined }],
    ['an "every N weeks" Rytm', { rhythm: { type: 'everyNWeeks', weeks: 2 } }],
    ['a non-boolean active flag', { active: 'yes' }],
    ['an unknown field', { userId: 'u2' }],
  ])('rejects %s', (_label, override) => {
    expect(() =>
      validateCreateRecurringTask({
        ...validTemplate,
        ...override,
      } as CreateRecurringTaskDto),
    ).toThrow(BadRequestException);
  });

  it('rejects an empty PATCH', () => {
    expect(() => validateUpdateRecurringTask({})).toThrow(BadRequestException);
  });
});
