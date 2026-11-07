import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import type { Exercise } from '@lifehub/domain';
import { awaitRequest } from '../../goals/goal-details/http-testing';
import { ExercisePicker } from './exercise-picker';

const LIBRARY: Exercise[] = [
  {
    id: 'ex1',
    name: 'Kot-krowa',
    description: 'Krok 1',
    bodyParts: ['back'],
    trainingTypes: ['stretching'],
    helpUrl: null,
  },
  {
    id: 'ex2',
    name: 'Rozciąganie łydki',
    description: '',
    bodyParts: ['calves'],
    trainingTypes: ['stretching'],
    helpUrl: null,
  },
];

/** The library request of a stretching routine with no other filter. */
const LIBRARY_URL = '/api/training/exercises?type=stretching';

describe('ExercisePicker', () => {
  let httpMock: HttpTestingController;
  let fixture: ComponentFixture<ExercisePicker>;
  let picked: Exercise[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExercisePicker],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ExercisePicker);
    picked = [];
    fixture.componentInstance.picked.subscribe((exercise) =>
      picked.push(exercise),
    );
    fixture.componentRef.setInput('type', 'stretching');
    fixture.componentRef.setInput('open', true);
  });

  afterEach(() => {
    fixture.destroy();
    httpMock.verify();
  });

  function el<T extends HTMLElement>(testid: string): T | null {
    return document.querySelector<T>(`[data-testid="${testid}"]`);
  }

  async function loadLibrary(): Promise<void> {
    (await awaitRequest(httpMock, LIBRARY_URL)).flush(LIBRARY);
    await fixture.whenStable();
  }

  it("lists the routine type's exercises without photos and picks one", async () => {
    await loadLibrary();

    const option = el('exercise-option-ex1');
    expect(option?.querySelector('img')).toBeNull();
    option?.click();

    expect(picked.map((exercise) => exercise.id)).toEqual(['ex1']);
  });

  it('filters by one body part, "Wszystkie" clears it', async () => {
    await loadLibrary();
    expect(el('exercise-body-part-all')?.getAttribute('aria-pressed')).toBe(
      'true',
    );

    el('exercise-body-part-calves')?.click();
    await new Promise((resolve) => setTimeout(resolve));
    (
      await awaitRequest(
        httpMock,
        '/api/training/exercises?bodyPart=calves&type=stretching',
      )
    ).flush([LIBRARY[1]]);
    await fixture.whenStable();

    expect(el('exercise-body-part-calves')?.getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(el('exercise-option-ex1')).toBeNull();
    expect(el('exercise-option-ex2')).toBeTruthy();

    el('exercise-body-part-all')?.click();
    await new Promise((resolve) => setTimeout(resolve));
    (await awaitRequest(httpMock, LIBRARY_URL)).flush(LIBRARY);
    await fixture.whenStable();
    expect(el('exercise-option-ex1')).toBeTruthy();
  });

  it('searches the library through the API, together with the type', async () => {
    await loadLibrary();

    const input = el<HTMLInputElement>('exercise-search');
    if (!input) throw new Error('search input missing');
    input.value = 'kot';
    input.dispatchEvent(new Event('input'));
    // The query is debounced before it is sent (the pending resource keeps the
    // fixture unstable, so wait on the clock rather than `whenStable`).
    await new Promise((resolve) => setTimeout(resolve, 300));

    (
      await awaitRequest(
        httpMock,
        '/api/training/exercises?search=kot&type=stretching',
      )
    ).flush([LIBRARY[0]]);
    await fixture.whenStable();

    expect(el('exercise-option-ex1')).toBeTruthy();
    expect(el('exercise-option-ex2')).toBeNull();
  });

  it('opens the help of an exercise', async () => {
    await loadLibrary();

    el('exercise-info-ex1')?.querySelector('button')?.click();
    await fixture.whenStable();

    expect(el('exercise-help')?.textContent).toContain('Krok 1');
  });

  it('adds a custom exercise pre-set to the routine type and picks it right away', async () => {
    await loadLibrary();

    el('exercise-create')?.click();
    await fixture.whenStable();
    const name = el<HTMLInputElement>('exercise-name');
    if (!name) throw new Error('exercise form missing');
    name.value = 'Wall angel';
    name.dispatchEvent(new Event('input'));
    el('exercise-form')?.dispatchEvent(new Event('submit'));

    const create = httpMock.expectOne(
      (request) =>
        request.method === 'POST' && request.url === '/api/training/exercises',
    );
    expect(create.request.body.trainingTypes).toEqual(['stretching']);
    const created: Exercise = {
      id: 'ex9',
      name: 'Wall angel',
      description: '',
      bodyParts: [],
      trainingTypes: ['stretching'],
      helpUrl: null,
    };
    create.flush(created);

    expect(picked.map((exercise) => exercise.id)).toEqual(['ex9']);
    // The library reloads so the new exercise shows up next time.
    (await awaitRequest(httpMock, LIBRARY_URL)).flush([...LIBRARY, created]);
  });
});
