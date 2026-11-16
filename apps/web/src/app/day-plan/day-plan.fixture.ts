import type { DayPlanView, DaySummaryView, TaskView } from '@lifehub/domain';

// Test-only builders shared by the Plan dnia specs.

export function makeTask(overrides: Partial<TaskView> = {}): TaskView {
  return {
    id: 't1',
    title: 'Zadzwonić do mechanika',
    note: null,
    status: 'todo',
    recurringTaskId: null,
    copiedFromId: null,
    ref: null,
    ...overrides,
  };
}

export function makePlan(overrides: Partial<DayPlanView> = {}): DayPlanView {
  return {
    date: '2026-11-16',
    exists: true,
    plannedAt: '2026-11-15T20:08:00.000Z',
    tasks: [],
    ...overrides,
  };
}

export function makeSummary(
  overrides: Partial<DaySummaryView> = {},
): DaySummaryView {
  return {
    date: '2026-11-16',
    exists: false,
    planned: false,
    taskCount: 0,
    doneCount: 0,
    ...overrides,
  };
}
