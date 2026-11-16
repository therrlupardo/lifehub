import { BadRequestException } from '@nestjs/common';
import { DayPlanController } from './day-plan.controller';
import type { CatchUpService } from './catch-up.service';
import type { DayPlanService } from './day-plan.service';
import type { RecurringTasksService } from './recurring-tasks.service';

const buildController = () => {
  const dayPlans = {
    getPlan: jest.fn().mockResolvedValue({ date: '2026-11-16' }),
    listDays: jest.fn().mockResolvedValue([]),
    approve: jest.fn().mockResolvedValue({ date: '2026-11-17' }),
    addTask: jest.fn().mockResolvedValue({ id: 'task-1' }),
    updateTask: jest.fn().mockResolvedValue({ id: 'task-1' }),
    removeTask: jest.fn().mockResolvedValue(undefined),
    reorder: jest.fn().mockResolvedValue({ date: '2026-11-16' }),
  };
  const recurringTasks = {
    list: jest.fn().mockResolvedValue([]),
    create: jest.fn().mockResolvedValue({ id: 'tpl-1' }),
    update: jest.fn().mockResolvedValue({ id: 'tpl-1' }),
    remove: jest.fn().mockResolvedValue(undefined),
  };
  const catchUp = {
    suggestions: jest.fn().mockResolvedValue([]),
    accept: jest.fn().mockResolvedValue({ id: 'copy' }),
    dismiss: jest.fn().mockResolvedValue(undefined),
  };
  const controller = new DayPlanController(
    dayPlans as unknown as DayPlanService,
    recurringTasks as unknown as RecurringTasksService,
    catchUp as unknown as CatchUpService,
  );
  return { controller, dayPlans, recurringTasks, catchUp };
};

describe('DayPlanController', () => {
  it('reads a day and the day axis for the caller', async () => {
    const { controller, dayPlans } = buildController();

    await controller.getPlan('u1', '2026-11-16');
    await controller.listDays('u1', '2026-11-01', '2026-11-30');

    expect(dayPlans.getPlan).toHaveBeenCalledWith('u1', '2026-11-16');
    expect(dayPlans.listDays).toHaveBeenCalledWith(
      'u1',
      '2026-11-01',
      '2026-11-30',
    );
  });

  it('validates days and ranges before touching the service', async () => {
    const { controller, dayPlans, catchUp } = buildController();

    await expect(controller.getPlan('u1', '16.11.2026')).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      controller.listDays('u1', '2026-01-01', '2026-12-31'),
    ).rejects.toThrow(BadRequestException);
    await expect(controller.approve('u1', '2026-13-01')).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      controller.acceptCatchUp('u1', 'tomorrow', 'task-1'),
    ).rejects.toThrow(BadRequestException);
    expect(dayPlans.getPlan).not.toHaveBeenCalled();
    expect(dayPlans.listDays).not.toHaveBeenCalled();
    expect(dayPlans.approve).not.toHaveBeenCalled();
    expect(catchUp.accept).not.toHaveBeenCalled();
  });

  it('validates task bodies before touching the service', async () => {
    const { controller, dayPlans } = buildController();

    await controller.addTask('u1', '2026-11-16', { title: 'Kupić mleko' });
    expect(dayPlans.addTask).toHaveBeenCalledWith('u1', '2026-11-16', {
      title: 'Kupić mleko',
    });
    await controller.updateTask('u1', 'task-1', { status: 'done' });
    expect(dayPlans.updateTask).toHaveBeenCalledWith('u1', 'task-1', {
      status: 'done',
    });

    await expect(
      controller.addTask('u1', '2026-11-16', { title: '' }),
    ).rejects.toThrow(BadRequestException);
    await expect(controller.updateTask('u1', 'task-1', {})).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      controller.reorder('u1', '2026-11-16', { taskIds: ['a', 'a'] }),
    ).rejects.toThrow(BadRequestException);
    expect(dayPlans.addTask).toHaveBeenCalledTimes(1);
    expect(dayPlans.updateTask).toHaveBeenCalledTimes(1);
    expect(dayPlans.reorder).not.toHaveBeenCalled();
  });

  it('routes Nadrobienie to the catch-up service', async () => {
    const { controller, catchUp } = buildController();

    await controller.catchUpSuggestions('u1', '2026-11-19');
    await controller.acceptCatchUp('u1', '2026-11-19', 'task-1');
    await controller.dismissCatchUp('u1', '2026-11-19', 'task-2');

    expect(catchUp.suggestions).toHaveBeenCalledWith('u1', '2026-11-19');
    expect(catchUp.accept).toHaveBeenCalledWith('u1', '2026-11-19', 'task-1');
    expect(catchUp.dismiss).toHaveBeenCalledWith('u1', '2026-11-19', 'task-2');
  });

  it('validates recurring task bodies before touching the service', async () => {
    const { controller, recurringTasks } = buildController();
    const body = { title: 'Rozciąganie', rhythm: { type: 'daily' as const } };

    await controller.createRecurringTask('u1', body);
    expect(recurringTasks.create).toHaveBeenCalledWith('u1', body);

    await expect(
      controller.createRecurringTask('u1', {
        title: 'Rozciąganie',
        rhythm: { type: 'weekdays', weekdays: [] },
      }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      controller.updateRecurringTask('u1', 'tpl-1', {}),
    ).rejects.toThrow(BadRequestException);
    expect(recurringTasks.create).toHaveBeenCalledTimes(1);
    expect(recurringTasks.update).not.toHaveBeenCalled();

    await controller.removeRecurringTask('u1', 'tpl-1');
    expect(recurringTasks.remove).toHaveBeenCalledWith('u1', 'tpl-1');
  });
});
