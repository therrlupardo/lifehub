import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import type { Exercise } from '@lifehub/domain';
import { ExerciseHelp } from './exercise-help';

const EXERCISE: Exercise = {
  id: 'ex1',
  name: 'Kot-krowa',
  description: 'Uklęknij na czworakach.\n\nWygnij plecy w górę.\nOpuść brzuch.',
  bodyParts: ['back'],
  trainingTypes: ['stretching'],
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

  it('shows one step per description line and no photos', async () => {
    await show(EXERCISE);

    const steps = all('exercise-help-steps')[0].querySelectorAll('li');
    expect(Array.from(steps).map((step) => step.textContent?.trim())).toEqual([
      'Uklęknij na czworakach.',
      'Wygnij plecy w górę.',
      'Opuść brzuch.',
    ]);
    expect(all('exercise-help')[0].querySelector('img')).toBeNull();
  });

  it('shows no link when the exercise has no own help page', async () => {
    await show(EXERCISE);

    expect(all('exercise-help-link')).toHaveLength(0);
  });

  it("links the exercise's own help page, opened safely", async () => {
    await show({ ...EXERCISE, helpUrl: 'https://example.test/kot-krowa' });

    const link = all('exercise-help-link')[0] as HTMLAnchorElement;
    expect(link.href).toBe('https://example.test/kot-krowa');
    expect(link.textContent).toContain('Otwórz instrukcję');
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener noreferrer');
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
