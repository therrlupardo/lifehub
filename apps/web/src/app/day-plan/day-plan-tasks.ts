import type { TaskStatus, TaskView } from '@lifehub/domain';

// Rules of the Plan dnia screens shared by the Kokpit tile, the day plan
// screen and the Wieczorne planowanie wizard (#123).

/** Done and total Zadania of a plan — the "2/6" of the tile and the axis. */
export interface DayProgress {
  done: number;
  total: number;
}

export function dayProgress(tasks: readonly TaskView[]): DayProgress {
  return {
    done: tasks.filter((task) => task.status === 'done').length,
    total: tasks.length,
  };
}

/** The status the round check button sets: a done Zadanie unticks, anything else ticks. */
export function checkedStatus(status: TaskStatus): TaskStatus {
  switch (status) {
    case 'done':
      return 'todo';
    case 'todo':
    case 'skipped':
      return 'done';
  }
}

/** `tasks` with `updated` in place of the Zadanie of the same id. */
export function replaceTask(
  tasks: readonly TaskView[],
  updated: TaskView,
): TaskView[] {
  return tasks.map((task) => (task.id === updated.id ? updated : task));
}
