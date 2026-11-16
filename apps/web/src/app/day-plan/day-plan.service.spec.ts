import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DayPlanService } from './day-plan.service';

describe('DayPlanService', () => {
  let service: DayPlanService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(DayPlanService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  /** Subscribes, then returns the single request it issued. */
  function issue(call: () => { subscribe: () => unknown }) {
    call().subscribe();
    const [request] = httpMock.match(() => true);
    return request;
  }

  it('reads the day axis for a range of days', () => {
    const request = issue(() => service.days('2026-11-03', '2026-11-16'));

    expect(request.request.method).toBe('GET');
    expect(request.request.url).toBe('/api/day-plan/days');
    expect(request.request.params.get('from')).toBe('2026-11-03');
    expect(request.request.params.get('to')).toBe('2026-11-16');
    request.flush([]);
  });

  it('reads and approves the plan of a day', () => {
    const read = issue(() => service.day('2026-11-16'));
    expect(read.request.method).toBe('GET');
    expect(read.request.url).toBe('/api/day-plan/days/2026-11-16');
    read.flush({});

    const approve = issue(() => service.approve('2026-11-17'));
    expect(approve.request.method).toBe('POST');
    expect(approve.request.url).toBe('/api/day-plan/days/2026-11-17/approve');
    approve.flush({});
  });

  it('adds, edits, reorders and removes Zadania', () => {
    const create = issue(() =>
      service.createTask('2026-11-16', { title: 'Zakupy', note: null }),
    );
    expect(create.request.method).toBe('POST');
    expect(create.request.url).toBe('/api/day-plan/days/2026-11-16/tasks');
    expect(create.request.body).toEqual({ title: 'Zakupy', note: null });
    create.flush({});

    const update = issue(() => service.updateTask('t1', { status: 'done' }));
    expect(update.request.method).toBe('PATCH');
    expect(update.request.url).toBe('/api/day-plan/tasks/t1');
    expect(update.request.body).toEqual({ status: 'done' });
    update.flush({});

    const reorder = issue(() => service.reorder('2026-11-16', ['t2', 't1']));
    expect(reorder.request.method).toBe('PUT');
    expect(reorder.request.url).toBe('/api/day-plan/days/2026-11-16/order');
    expect(reorder.request.body).toEqual({ taskIds: ['t2', 't1'] });
    reorder.flush({});

    const remove = issue(() => service.removeTask('t1'));
    expect(remove.request.method).toBe('DELETE');
    expect(remove.request.url).toBe('/api/day-plan/tasks/t1');
    remove.flush(null);
  });

  it('reads, accepts and dismisses Nadrobienie suggestions', () => {
    const read = issue(() => service.catchUp('2026-11-17'));
    expect(read.request.url).toBe('/api/day-plan/days/2026-11-17/catch-up');
    read.flush([]);

    const accept = issue(() => service.acceptCatchUp('2026-11-17', 't9'));
    expect(accept.request.method).toBe('POST');
    expect(accept.request.url).toBe(
      '/api/day-plan/days/2026-11-17/catch-up/t9/accept',
    );
    accept.flush({});

    const dismiss = issue(() => service.dismissCatchUp('2026-11-17', 't9'));
    expect(dismiss.request.method).toBe('POST');
    expect(dismiss.request.url).toBe(
      '/api/day-plan/days/2026-11-17/catch-up/t9/dismiss',
    );
    dismiss.flush(null);
  });

  it('manages Zadania cykliczne', () => {
    const list = issue(() => service.recurringTasks());
    expect(list.request.url).toBe('/api/day-plan/recurring-tasks');
    list.flush([]);

    const rhythm = { type: 'daily' } as const;
    const create = issue(() =>
      service.createRecurringTask({ title: 'Podlać kwiaty', rhythm }),
    );
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual({ title: 'Podlać kwiaty', rhythm });
    create.flush({});

    const update = issue(() =>
      service.updateRecurringTask('r1', { active: false }),
    );
    expect(update.request.method).toBe('PATCH');
    expect(update.request.url).toBe('/api/day-plan/recurring-tasks/r1');
    update.flush({});

    const remove = issue(() => service.removeRecurringTask('r1'));
    expect(remove.request.method).toBe('DELETE');
    expect(remove.request.url).toBe('/api/day-plan/recurring-tasks/r1');
    remove.flush(null);
  });
});
