import {
  calendarDaysInRange,
  catchUpSuggestions,
  effectiveTaskStatus,
  materializesOccurrences,
  summarizeDay,
  tasksToDo,
  templatesDueOn,
  type CatchUpCandidate,
  type CatchUpSourcePlan,
  type RecurringTaskTemplate,
} from './day-plan';
import { taskRefKey, type TaskRef } from './task-ref';

// 2026-11-16 is a Monday.
const MONDAY = '2026-11-16';
const TUESDAY = '2026-11-17';
const WEDNESDAY = '2026-11-18';
const THURSDAY = '2026-11-19';

const task = (
  id: string,
  overrides: Partial<CatchUpCandidate> = {},
): CatchUpCandidate => ({
  id,
  status: 'todo',
  recurringTaskId: null,
  catchUpOutcome: null,
  refDone: false,
  ...overrides,
});

const plan = (
  day: string,
  planned: boolean,
  tasks: CatchUpCandidate[],
): CatchUpSourcePlan<CatchUpCandidate> => ({ day, planned, tasks });

describe('effectiveTaskStatus', () => {
  it('keeps done and skipped as stored', () => {
    expect(effectiveTaskStatus('done', MONDAY, WEDNESDAY, false)).toBe('done');
    expect(effectiveTaskStatus('skipped', WEDNESDAY, MONDAY, false)).toBe(
      'skipped',
    );
  });

  it('reads an unfinished Zadanie of a past day as Pominięte', () => {
    expect(effectiveTaskStatus('todo', MONDAY, TUESDAY, false)).toBe('skipped');
  });

  it('leaves today and future Zadania to do — nothing moves to the next day', () => {
    expect(effectiveTaskStatus('todo', MONDAY, MONDAY, false)).toBe('todo');
    expect(effectiveTaskStatus('todo', THURSDAY, MONDAY, false)).toBe('todo');
  });

  it('reads a Zadanie whose Odwołanie was done that day as done, whatever is stored', () => {
    expect(effectiveTaskStatus('todo', MONDAY, MONDAY, true)).toBe('done');
    // Not Pominięte once the day has passed, nor after a manual skip/untick.
    expect(effectiveTaskStatus('todo', MONDAY, TUESDAY, true)).toBe('done');
    expect(effectiveTaskStatus('skipped', MONDAY, MONDAY, true)).toBe('done');
  });
});

describe('materialization of Zadania cykliczne', () => {
  const daily: RecurringTaskTemplate = {
    id: 'daily',
    rhythm: { type: 'daily' },
    active: true,
    ref: null,
  };
  const weekends: RecurringTaskTemplate = {
    id: 'weekends',
    rhythm: { type: 'weekdays', weekdays: [5, 6] },
    active: true,
    ref: null,
  };
  const lastOfMonth: RecurringTaskTemplate = {
    id: 'last',
    rhythm: { type: 'monthDays', days: ['last'] },
    active: true,
    ref: null,
  };
  const paused: RecurringTaskTemplate = {
    ...daily,
    id: 'paused',
    active: false,
  };

  it('materializes today and later only, never the past', () => {
    expect(materializesOccurrences(MONDAY, MONDAY)).toBe(true);
    expect(materializesOccurrences(THURSDAY, MONDAY)).toBe(true);
    expect(materializesOccurrences(MONDAY, TUESDAY)).toBe(false);
  });

  it('owes a day an occurrence of each active template whose Rytm hits it', () => {
    const templates = [daily, weekends, lastOfMonth, paused];

    expect(templatesDueOn(templates, MONDAY, new Set())).toEqual([daily]);
    expect(templatesDueOn(templates, '2026-11-28', new Set())).toEqual([
      daily,
      weekends,
    ]);
    expect(templatesDueOn(templates, '2026-11-30', new Set())).toEqual([
      daily,
      lastOfMonth,
    ]);
  });

  it('puts monthly bills on their days only (#124: 1., 10. and 20. of the month)', () => {
    const monthly = (id: string, day: number): RecurringTaskTemplate => ({
      id,
      rhythm: { type: 'monthDays', days: [day] },
      active: true,
      ref: null,
    });
    const finances = monthly('finances', 1);
    const privateBills = monthly('private-bills', 10);
    const businessBills = monthly('business-bills', 20);
    const templates = [finances, privateBills, businessBills];
    const dueIds = (day: string) =>
      templatesDueOn(templates, day, new Set()).map(({ id }) => id);

    expect(dueIds('2026-12-01')).toEqual(['finances']);
    expect(dueIds('2026-12-10')).toEqual(['private-bills']);
    expect(dueIds('2026-12-20')).toEqual(['business-bills']);
    expect(dueIds('2026-12-02')).toEqual([]);
    expect(dueIds('2027-02-20')).toEqual(['business-bills']);
  });

  it('is idempotent: a template with an occurrence (even a deleted one) is not due again', () => {
    expect(
      templatesDueOn([daily, lastOfMonth], '2026-11-30', new Set(['daily'])),
    ).toEqual([lastOfMonth]);
  });
});

describe('day axis', () => {
  const daily: RecurringTaskTemplate = {
    id: 'daily',
    rhythm: { type: 'daily' },
    active: true,
    ref: null,
  };
  const stretching: TaskRef = { kind: 'routine', id: 'evening-stretching' };

  it('lists the calendar days of a range, both ends inclusive', () => {
    expect(calendarDaysInRange('2026-10-30', '2026-11-02')).toEqual([
      '2026-10-30',
      '2026-10-31',
      '2026-11-01',
      '2026-11-02',
    ]);
    expect(calendarDaysInRange(TUESDAY, MONDAY)).toEqual([]);
  });

  it('counts stored Zadania and, from today on, the occurrences still to come', () => {
    const facts = {
      exists: true,
      planned: true,
      tasks: [
        { status: 'done', ref: null },
        { status: 'todo', ref: null },
      ] as const,
      materializedIds: new Set<string>(),
      doneRefKeys: new Set<string>(),
    };

    expect(summarizeDay({ ...facts, day: TUESDAY }, [daily], MONDAY)).toEqual({
      date: TUESDAY,
      exists: true,
      planned: true,
      taskCount: 3,
      doneCount: 1,
    });
    // A past day shows only what it had.
    expect(
      summarizeDay({ ...facts, day: MONDAY }, [daily], TUESDAY).taskCount,
    ).toBe(2);
    // Already materialized — not counted twice.
    expect(
      summarizeDay(
        { ...facts, day: TUESDAY, materializedIds: new Set(['daily']) },
        [daily],
        MONDAY,
      ).taskCount,
    ).toBe(2);
  });

  it('counts as done the Zadania — stored or still to come — whose Odwołanie was done that day', () => {
    const facts = {
      day: MONDAY,
      exists: true,
      planned: false,
      tasks: [
        { status: 'todo', ref: stretching },
        { status: 'todo', ref: { kind: 'routine', id: 'other' } },
      ] as const,
      materializedIds: new Set<string>(),
      doneRefKeys: new Set([taskRefKey(stretching)]),
    };
    const stretchingTemplate = { ...daily, id: 'tpl', ref: stretching };

    expect(summarizeDay(facts, [stretchingTemplate], MONDAY)).toEqual({
      date: MONDAY,
      exists: true,
      planned: false,
      taskCount: 3,
      doneCount: 2,
    });
    // Nothing done on the day — nothing counts.
    expect(
      summarizeDay(
        { ...facts, doneRefKeys: new Set<string>() },
        [stretchingTemplate],
        MONDAY,
      ).doneCount,
    ).toBe(0);
  });
});

describe('tasksToDo (Poranny przegląd)', () => {
  const stretching: TaskRef = { kind: 'routine', id: 'evening-stretching' };
  const template = (
    id: string,
    overrides: Partial<RecurringTaskTemplate> = {},
  ) => ({
    id,
    title: `Szablon ${id}`,
    rhythm: { type: 'daily' } as const,
    active: true,
    ref: null,
    ...overrides,
  });
  const stored = (title: string, overrides: object = {}) => ({
    title,
    status: 'todo' as const,
    ref: null,
    ...overrides,
  });
  const facts = {
    day: MONDAY,
    exists: true,
    planned: true,
    tasks: [
      stored('Zakupy'),
      stored('Mail', { status: 'done' as const }),
      stored('Pominięte', { status: 'skipped' as const }),
      stored('Rozciąganie', { ref: stretching }),
    ],
    materializedIds: new Set(['materialized']),
    doneRefKeys: new Set([taskRefKey(stretching)]),
  };

  it('lists the stored Zadania still to do, then the occurrences still to come', () => {
    const toDo = tasksToDo(
      facts,
      [
        template('materialized'),
        template('paused', { active: false }),
        template('weekend', { rhythm: { type: 'weekdays', weekdays: [5, 6] } }),
        template('pending'),
        template('pending-done', { ref: stretching }),
      ],
      MONDAY,
    );

    expect(toDo.map(({ title }) => title)).toEqual([
      'Zakupy',
      'Szablon pending',
    ]);
  });

  it('is empty for a day without a plan or occurrences', () => {
    expect(
      tasksToDo(
        { ...facts, exists: false, tasks: [], materializedIds: new Set() },
        [],
        MONDAY,
      ),
    ).toEqual([]);
  });
});

describe('catchUpSuggestions (Nadrobienie)', () => {
  it('suggests, when planning Thursday, the Zadanie left in Monday’s plan with nothing planned Tuesday–Wednesday', () => {
    const plans = [
      plan(MONDAY, true, [task('done', { status: 'done' }), task('left-over')]),
      // Tuesday has tasks added by hand but was never Ułożony — it gives nothing.
      plan(TUESDAY, false, [task('tuesday-unplanned')]),
    ];

    expect(catchUpSuggestions(plans, THURSDAY, WEDNESDAY)).toEqual({
      fromDay: MONDAY,
      tasks: [task('left-over')],
    });
  });

  it('takes only the last Ułożony plan before the planned day', () => {
    const plans = [
      plan(MONDAY, true, [task('older')]),
      plan(TUESDAY, true, [task('latest')]),
      plan(THURSDAY, true, [task('the-day-itself')]),
    ];

    expect(catchUpSuggestions(plans, THURSDAY, WEDNESDAY)?.tasks).toEqual([
      task('latest'),
    ]);
  });

  it('on the day of planning also suggests today’s still to-do Zadania', () => {
    const plans = [
      plan(MONDAY, true, [
        task('not-yet-done'),
        task('skipped', { status: 'skipped' }),
      ]),
    ];

    expect(
      catchUpSuggestions(plans, TUESDAY, MONDAY)?.tasks.map(({ id }) => id),
    ).toEqual(['not-yet-done', 'skipped']);
  });

  it('never suggests a future day’s still to-do Zadania', () => {
    const plans = [plan(TUESDAY, true, [task('upcoming')])];

    expect(catchUpSuggestions(plans, WEDNESDAY, MONDAY)?.tasks).toEqual([]);
  });

  it('skips occurrences of Zadania cykliczne, decided suggestions and Zadania done through their Odwołanie', () => {
    const plans = [
      plan(MONDAY, true, [
        task('recurring', { recurringTaskId: 'template' }),
        task('accepted', { catchUpOutcome: 'accepted' }),
        task('dismissed', { catchUpOutcome: 'dismissed' }),
        task('routine-done', { refDone: true }),
        task('open'),
      ]),
    ];

    expect(
      catchUpSuggestions(plans, THURSDAY, WEDNESDAY)?.tasks.map(({ id }) => id),
    ).toEqual(['open']);
  });

  it('has no source without an earlier Ułożony plan', () => {
    expect(
      catchUpSuggestions(
        [plan(MONDAY, false, [task('a')])],
        THURSDAY,
        WEDNESDAY,
      ),
    ).toBeNull();
    expect(catchUpSuggestions([], THURSDAY, WEDNESDAY)).toBeNull();
  });
});
