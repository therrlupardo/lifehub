import { Component, computed, inject, ViewEncapsulation } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { polishCalendarDay, type TaskView } from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import { DayPlanService } from '../day-plan.service';
import { DayPlanEditor } from '../day-plan-editor';
import { dayProgress } from '../day-plan-tasks';
import { TaskCheck } from '../task-check/task-check';

/** How many Zadania to do the tile lists before "+N więcej". */
const LISTED_TASKS = 4;

/**
 * The Plan dnia tile of the Kokpit (#122, prototype #106 variant D): today's
 * progress, the first Zadania still to do — tickable in place — and the way
 * into the day plan screen. Loads itself, like the streak tile.
 */
@Component({
  selector: 'lh-day-plan-tile',
  imports: [ButtonModule, RouterLink, TaskCheck],
  templateUrl: './day-plan-tile.html',
  styleUrl: './day-plan-tile.scss',
  encapsulation: ViewEncapsulation.None,
})
export class DayPlanTile {
  private readonly api = inject(DayPlanService);

  private readonly today = polishCalendarDay(new Date());

  protected readonly plan = rxResource({
    params: () => this.today,
    stream: ({ params: day }) => this.api.day(day),
  });

  protected readonly editor = new DayPlanEditor(this.plan);

  private readonly tasks = computed<TaskView[]>(() =>
    this.plan.hasValue() ? this.plan.value().tasks : [],
  );

  protected readonly progress = computed(() => dayProgress(this.tasks()));

  protected readonly progressPercent = computed(() => {
    const { done, total } = this.progress();
    return total === 0 ? 0 : Math.round((100 * done) / total);
  });

  private readonly todoTasks = computed(() =>
    this.tasks().filter((task) => task.status === 'todo'),
  );

  protected readonly listedTasks = computed(() =>
    this.todoTasks().slice(0, LISTED_TASKS),
  );

  protected readonly moreCount = computed(() =>
    Math.max(this.todoTasks().length - LISTED_TASKS, 0),
  );
}
