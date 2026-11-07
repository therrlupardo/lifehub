import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import type { Exercise } from '@lifehub/domain';
import { ExerciseHelp } from './exercise-help';

const EXERCISE: Exercise = {
  id: 'ex1',
  name: 'Kot-krowa',
  description: 'Uklęknij na czworakach.\n\nWygnij plecy w górę.\nOpuść brzuch.',
  media: ['https://example.test/kot/0.jpg', 'https://example.test/kot/1.jpg'],
  helpUrl: null,
};

describe('ExerciseHelp', () => {
  let fixture: ComponentFixture<ExerciseHelp>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExerciseHelp],
      providers: [provideNoopAnimations()],
    }).compileComponents();
    fixture = TestBed.createComponent(ExerciseHelp);
  });

  afterEach(() => fixture.destroy());

  async function show(exercise: Exercise | null): Promise<void> {
    fixture.componentRef.setInput('exercise', exercise);
    await fixture.whenStable();
  }

  function all(testid: string): HTMLElement[] {
    return Array.from(
      document.querySelectorAll<HTMLElement>(`[data-testid="${testid}"]`),
    );
  }

  it('stays closed without an exercise', async () => {
    await show(null);
    expect(all('exercise-help')).toHaveLength(0);
  });

  it('shows every photo and one step per description line', async () => {
    await show(EXERCISE);

    expect(all('exercise-help-photo')).toHaveLength(2);
    const steps = all('exercise-help-steps')[0].querySelectorAll('li');
    expect(Array.from(steps).map((step) => step.textContent?.trim())).toEqual([
      'Uklęknij na czworakach.',
      'Wygnij plecy w górę.',
      'Opuść brzuch.',
    ]);
  });

  it('falls back to an honestly labelled video search, opened safely', async () => {
    await show(EXERCISE);

    const link = all('exercise-help-link')[0] as HTMLAnchorElement;
    expect(link.textContent).toContain('Szukaj filmu z instrukcją');
    expect(link.href).toBe(
      'https://www.youtube.com/results?search_query=' +
        encodeURIComponent('Kot-krowa ćwiczenie'),
    );
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener noreferrer');
  });

  it("links the exercise's own help page when it has one", async () => {
    await show({ ...EXERCISE, helpUrl: 'https://example.test/kot-krowa' });

    const link = all('exercise-help-link')[0] as HTMLAnchorElement;
    expect(link.href).toBe('https://example.test/kot-krowa');
    expect(link.textContent).toContain('Otwórz instrukcję');
  });

  it('hides a photo that fails to load', async () => {
    await show(EXERCISE);

    all('exercise-help-photo')[0].dispatchEvent(new Event('error'));
    await fixture.whenStable();

    expect(all('exercise-help-photo')).toHaveLength(1);
  });

  it('says so when there is no description, and offers editing on request', async () => {
    fixture.componentRef.setInput('editable', true);
    await show({ ...EXERCISE, description: '' });
    const edited: Exercise[] = [];
    fixture.componentInstance.edit.subscribe((exercise) =>
      edited.push(exercise),
    );

    expect(all('exercise-help-no-steps')).toHaveLength(1);
    all('exercise-help-edit')[0].querySelector('button')?.click();

    expect(edited.map((exercise) => exercise.id)).toEqual(['ex1']);
  });
});
