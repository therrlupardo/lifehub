import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { Exercise } from '@lifehub/domain';
import { ExerciseForm } from './exercise-form';

const EXERCISE: Exercise = {
  id: 'ex1',
  name: 'Kot-krowa',
  description: 'Krok 1',
  media: [],
  helpUrl: 'https://example.test/kot',
};

describe('ExerciseForm', () => {
  let httpMock: HttpTestingController;
  let fixture: ComponentFixture<ExerciseForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExerciseForm],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ExerciseForm);
  });

  afterEach(() => httpMock.verify());

  function el<T extends HTMLElement>(testid: string): T {
    return (fixture.nativeElement as HTMLElement).querySelector(
      `[data-testid="${testid}"]`,
    ) as T;
  }

  function type(testid: string, value: string): void {
    const field = el<HTMLInputElement>(testid);
    field.value = value;
    field.dispatchEvent(new Event('input'));
  }

  function submit(): void {
    el<HTMLFormElement>('exercise-form').dispatchEvent(new Event('submit'));
  }

  it('creates a custom exercise prefilled with the search text', async () => {
    fixture.componentRef.setInput('initialName', ' Wall angel ');
    await fixture.whenStable();
    const saved: Exercise[] = [];
    fixture.componentInstance.saved.subscribe((exercise) =>
      saved.push(exercise),
    );

    expect(el<HTMLInputElement>('exercise-name').value).toBe('Wall angel');
    type('exercise-description', 'Plecy przy ścianie');
    submit();

    const request = httpMock.expectOne('/api/training/exercises');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      name: 'Wall angel',
      description: 'Plecy przy ścianie',
      helpUrl: null,
    });
    request.flush({ ...EXERCISE, id: 'new', name: 'Wall angel' });
    expect(saved.map((exercise) => exercise.id)).toEqual(['new']);
  });

  it('blocks a blank name and a non-http link', async () => {
    await fixture.whenStable();
    type('exercise-help-url', 'youtube.com/abc');
    submit();
    await fixture.whenStable();

    expect(el('exercise-name-error')).toBeTruthy();
    expect(el('exercise-help-url-error')).toBeTruthy();
    httpMock.expectNone('/api/training/exercises');
  });

  it('patches an edited exercise; clearing the link sends null', async () => {
    fixture.componentRef.setInput('exercise', EXERCISE);
    await fixture.whenStable();

    type('exercise-help-url', '  ');
    submit();

    const request = httpMock.expectOne('/api/training/exercises/ex1');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({
      name: 'Kot-krowa',
      description: 'Krok 1',
      helpUrl: null,
    });
    request.flush(EXERCISE);
  });

  it('shows a plain Polish message when the API rejects the exercise', async () => {
    fixture.componentRef.setInput('initialName', 'X');
    await fixture.whenStable();
    submit();

    httpMock
      .expectOne('/api/training/exercises')
      .flush(
        { message: 'helpUrl must be an http(s) URL' },
        { status: 400, statusText: 'Bad Request' },
      );
    await fixture.whenStable();

    expect(el('exercise-api-error').textContent).toContain(
      'Nie udało się zapisać ćwiczenia. Spróbuj ponownie.',
    );
    expect(el('exercise-api-error').textContent).not.toContain('helpUrl');
  });
});
