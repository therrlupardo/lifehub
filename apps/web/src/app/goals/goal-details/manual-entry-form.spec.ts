import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { ManualEntryView } from '@lifehub/domain';
import { ManualEntryForm } from './manual-entry-form';

describe('ManualEntryForm', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ManualEntryForm],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  async function render(
    year: number,
    entry: ManualEntryView | null = null,
  ): Promise<ComponentFixture<ManualEntryForm>> {
    const fixture = TestBed.createComponent(ManualEntryForm);
    fixture.componentRef.setInput('goalId', 'goal-1');
    fixture.componentRef.setInput('year', year);
    fixture.componentRef.setInput('entry', entry);
    await fixture.whenStable();
    return fixture;
  }

  /** The form's field tree — protected, reached through element access. */
  function fields(fixture: ComponentFixture<ManualEntryForm>) {
    return fixture.componentInstance['entryForm'];
  }

  async function submit(fixture: ComponentFixture<ManualEntryForm>) {
    const element = fixture.nativeElement as HTMLElement;
    element
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
  }

  function text(fixture: ComponentFixture<ManualEntryForm>, testId: string) {
    return (fixture.nativeElement as HTMLElement)
      .querySelector(`[data-testid="${testId}"]`)
      ?.textContent?.trim();
  }

  it('rejects a blank or zero value without calling the API', async () => {
    const fixture = await render(2020);
    await submit(fixture);
    expect(text(fixture, 'entry-value-error')).toBe(
      'Podaj liczbę różną od zera.',
    );

    fields(fixture).value().value.set(0);
    await submit(fixture);
    expect(text(fixture, 'entry-value-error')).toBe(
      'Podaj liczbę różną od zera.',
    );
    httpMock.expectNone('/api/goals/goal-1/entries');
  });

  it('rejects a note longer than 500 characters', async () => {
    const fixture = await render(2020);
    fields(fixture).value().value.set(1);
    fields(fixture).note().value.set('x'.repeat(501));
    await submit(fixture);
    expect(text(fixture, 'entry-note-error')).toContain('500');
    httpMock.expectNone('/api/goals/goal-1/entries');
  });

  it('rejects a date outside the goal year', async () => {
    const fixture = await render(2020);
    fields(fixture).value().value.set(1);
    fields(fixture)
      .eventDate()
      .value.set(new Date(2021, 0, 1));
    await submit(fixture);
    expect(text(fixture, 'entry-date-error')).toBe(
      'Wybierz dzień z roku 2020.',
    );
    httpMock.expectNone('/api/goals/goal-1/entries');
  });

  it('adds an entry at local noon, defaulting a past year to 31.12', async () => {
    const fixture = await render(2020);
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);
    fields(fixture).value().value.set(-2);
    fields(fixture).note().value.set('  korekta  ');
    await submit(fixture);

    const request = httpMock.expectOne('/api/goals/goal-1/entries');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      eventDate: new Date(2020, 11, 31, 12).toISOString(),
      value: -2,
      note: 'korekta',
    });
    request.flush({ id: 'entry-1' });
    expect(saved).toHaveBeenCalled();
  });

  it('defaults a future year to 1.01 and sends an empty note as null', async () => {
    const fixture = await render(new Date().getFullYear() + 1);
    fields(fixture).value().value.set(5);
    await submit(fixture);

    const request = httpMock.expectOne('/api/goals/goal-1/entries');
    expect(request.request.body).toEqual({
      eventDate: new Date(new Date().getFullYear() + 1, 0, 1, 12).toISOString(),
      value: 5,
      note: null,
    });
    request.flush({ id: 'entry-1' });
  });

  it('edits an existing entry with PATCH, prefilled from it', async () => {
    const fixture = await render(2020, {
      id: 'entry-7',
      eventDate: new Date(2020, 5, 10, 12).toISOString(),
      value: 4,
      note: 'stare',
    });
    expect(fields(fixture).value().value()).toBe(4);
    fields(fixture).value().value.set(6);
    await submit(fixture);

    const request = httpMock.expectOne('/api/goals/goal-1/entries/entry-7');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({
      eventDate: new Date(2020, 5, 10, 12).toISOString(),
      value: 6,
      note: 'stare',
    });
    request.flush({});
  });

  it('shows a plain message for an API rejection and does not emit saved', async () => {
    const fixture = await render(2020);
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);
    fields(fixture).value().value.set(1);
    await submit(fixture);

    httpMock
      .expectOne('/api/goals/goal-1/entries')
      .flush(
        { message: 'Goal for 2020 is FROZEN — this change is not allowed' },
        { status: 409, statusText: 'Conflict' },
      );
    await fixture.whenStable();
    expect(text(fixture, 'entry-api-error')).toBe(
      'Nie udało się zapisać wpisu. Spróbuj ponownie.',
    );
    expect(saved).not.toHaveBeenCalled();
  });
});
