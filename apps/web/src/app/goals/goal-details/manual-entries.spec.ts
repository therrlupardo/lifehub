import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { ManualEntryView } from '@lifehub/domain';
import { ConfirmationService, type Confirmation } from 'primeng/api';
import { awaitRequest } from './http-testing';
import { ManualEntries } from './manual-entries';

const ENTRIES_URL = '/api/goals/goal-1/entries';

const entries: ManualEntryView[] = [
  {
    id: 'older',
    eventDate: '2026-02-01T11:00:00Z',
    value: 3,
    note: 'start',
  },
  { id: 'newer', eventDate: '2026-05-01T10:00:00Z', value: -1, note: null },
];

describe('ManualEntries', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ManualEntries],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  async function render(
    editable: boolean,
    list: ManualEntryView[] = entries,
  ): Promise<ComponentFixture<ManualEntries>> {
    const fixture = TestBed.createComponent(ManualEntries);
    fixture.componentRef.setInput('goalId', 'goal-1');
    fixture.componentRef.setInput('year', 2026);
    fixture.componentRef.setInput('editable', editable);
    fixture.detectChanges();
    (await awaitRequest(httpMock, ENTRIES_URL)).flush(list);
    await fixture.whenStable();
    return fixture;
  }

  const query = (fixture: ComponentFixture<ManualEntries>, selector: string) =>
    (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
      selector,
    );

  /** Clicks the inner <button> of a PrimeNG `p-button` host. */
  function click(host: HTMLElement | undefined): void {
    (host?.querySelector('button') ?? host)?.click();
  }

  it('lists entries newest first with their values and notes', async () => {
    const fixture = await render(true);
    const items = query(fixture, '.lh-entries__item');
    expect(items).toHaveLength(2);
    expect(items[0].dataset['testid']).toBe('entry-newer');
    expect(items[1].textContent).toContain('1 lutego 2026');
    expect(items[1].textContent).toContain('start');
  });

  it('shows the empty state', async () => {
    const fixture = await render(true, []);
    expect(query(fixture, '[data-testid="entries-empty"]')).toHaveLength(1);
  });

  it('offers add / edit / delete only while editable', async () => {
    const editable = await render(true);
    expect(query(editable, '[data-testid="entry-add"]')).toHaveLength(1);
    expect(query(editable, '[data-testid="entry-edit"]')).toHaveLength(2);
    expect(query(editable, '[data-testid="entry-delete"]')).toHaveLength(2);

    const frozen = await render(false);
    expect(query(frozen, '[data-testid="entry-add"]')).toHaveLength(0);
    expect(query(frozen, '[data-testid="entry-edit"]')).toHaveLength(0);
    expect(query(frozen, '[data-testid="entry-delete"]')).toHaveLength(0);
  });

  it('deletes an entry after confirmation, then reloads and emits changed', async () => {
    const fixture = await render(true);
    const confirmation = fixture.debugElement.injector.get(ConfirmationService);
    let request: Confirmation | undefined;
    vi.spyOn(confirmation, 'confirm').mockImplementation((options) => {
      request = options;
      return confirmation;
    });
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);

    click(query(fixture, '[data-testid="entry-delete"]')[0]);
    expect(request?.message).toBe('Usunąć ten wpis?');
    httpMock.expectNone(`${ENTRIES_URL}/newer`);

    request?.accept?.();
    const deletion = httpMock.expectOne(`${ENTRIES_URL}/newer`);
    expect(deletion.request.method).toBe('DELETE');
    deletion.flush(null);

    (await awaitRequest(httpMock, ENTRIES_URL)).flush([entries[0]]);
    await fixture.whenStable();
    expect(changed).toHaveBeenCalledTimes(1);
    expect(query(fixture, '.lh-entries__item')).toHaveLength(1);
  });

  it('keeps the entry and shows the error when deleting fails', async () => {
    const fixture = await render(true);
    const confirmation = fixture.debugElement.injector.get(ConfirmationService);
    vi.spyOn(confirmation, 'confirm').mockImplementation((options) => {
      options.accept?.();
      return confirmation;
    });
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);

    click(query(fixture, '[data-testid="entry-delete"]')[0]);
    httpMock
      .expectOne(`${ENTRIES_URL}/newer`)
      .flush(
        { message: 'Goal for 2025 is FROZEN — this change is not allowed' },
        { status: 409, statusText: 'Conflict' },
      );
    await fixture.whenStable();

    expect(
      query(fixture, '[data-testid="entry-delete-error"]')[0]?.textContent,
    ).toContain('Nie udało się usunąć wpisu. Spróbuj ponownie.');
    expect(changed).not.toHaveBeenCalled();
  });

  it('opens the add form in a dialog', async () => {
    const fixture = await render(true);
    click(query(fixture, '[data-testid="entry-add"]')[0]);
    await fixture.whenStable();
    expect(
      document.querySelector('[data-testid="manual-entry-form"]'),
    ).not.toBeNull();
  });
});
