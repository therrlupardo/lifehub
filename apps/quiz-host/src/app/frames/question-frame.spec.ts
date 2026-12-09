import { TestBed } from '@angular/core/testing';
import { QuestionDto } from '@lifehub/quiz-contract';
import { buildSlides, QuestionSlide } from '../quiz/slides';
import { FICTIONAL_QUIZ } from '../testing/fictional-quiz';
import { QuestionFrame } from './question-frame';

const SLIDES = buildSlides(FICTIONAL_QUIZ);

function slideOf(id: string, kind: 'question' | 'answer'): QuestionSlide {
  const slide = SLIDES.find(
    (candidate): candidate is QuestionSlide =>
      candidate.kind === kind && candidate.question.id === id,
  );
  if (!slide) {
    throw new Error(`Brak slajdu ${kind} dla ${id}`);
  }
  return slide;
}

async function render(id: string, kind: 'question' | 'answer') {
  const fixture = TestBed.createComponent(QuestionFrame);
  fixture.componentRef.setInput('slide', slideOf(id, kind));
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('QuestionFrame', () => {
  const validIds = FICTIONAL_QUIZ.sections
    .flatMap((section) => section.questions)
    .filter((question: QuestionDto) => !question.invalid)
    .map((question) => question.id);

  it.each(validIds)('renders %s as a question and as an answer', async (id) => {
    const question = await render(id, 'question');
    expect(
      question.querySelector('.lower-third__kind')?.textContent,
    ).not.toContain('Odpowiedź');
    const answer = await render(id, 'answer');
    expect(answer.querySelector('.lower-third__kind')?.textContent).toContain(
      'Odpowiedź',
    );
    expect(answer.querySelector('.rail--answer')).not.toBeNull();
  });

  it('shows the question image, and on the answer its own or the same one', async () => {
    const imageOf = async (id: string, kind: 'question' | 'answer') =>
      (await render(id, kind))
        .querySelector('.content__image')
        ?.getAttribute('src');
    expect(await imageOf('q-who', 'question')).toBe(
      '/api/questions/q-who/images/question',
    );
    expect(await imageOf('q-who', 'answer')).toBe(
      '/api/questions/q-who/images/answer',
    );
    expect(await imageOf('q-open', 'answer')).toBe(
      '/api/questions/q-open/images/question',
    );
    expect(await imageOf('q-abc', 'question')).toBeUndefined();
  });

  it('marks the rail with the current and done questions', async () => {
    const element = await render('q-abc', 'question');
    const cells = [...element.querySelectorAll('.rail__cell')];
    expect(cells.map((cell) => cell.className.includes('--current'))).toEqual([
      false,
      false,
      true,
      false,
      false,
    ]);
    expect(
      cells.filter((cell) => cell.className.includes('--done')),
    ).toHaveLength(2);
  });

  it('hides the ABC answer on the question and highlights it on the answer', async () => {
    const question = await render('q-abc', 'question');
    expect(question.querySelector('.option--correct')).toBeNull();
    const answer = await render('q-abc', 'answer');
    expect(answer.querySelector('.option--correct')?.textContent).toContain(
      'Klub B',
    );
    expect(answer.querySelectorAll('.option--wrong')).toHaveLength(2);
  });

  it('shows ABC option details only on the answer', async () => {
    const question = await render('q-abc', 'question');
    expect(question.querySelector('.option__detail')).toBeNull();
    const answer = await render('q-abc', 'answer');
    expect(
      [...answer.querySelectorAll('.option__detail')].map((detail) =>
        detail.textContent?.trim(),
      ),
    ).toEqual(['3', '7', '5']);
  });

  it('covers hidden players on the pitch and reveals them on the answer', async () => {
    const question = await render('q-lineups', 'question');
    expect(question.querySelectorAll('.player')).toHaveLength(22);
    expect(question.querySelectorAll('.player--hidden')).toHaveLength(3);
    expect(question.textContent).not.toContain('Gracz aa0');
    expect(question.textContent).toContain('01.05.2020');
    const answer = await render('q-lineups', 'answer');
    expect(answer.querySelectorAll('.player--revealed')).toHaveLength(3);
    expect(answer.textContent).toContain('Gracz aa0');
  });

  it('writes numbers dark on a light shirt and light on a dark one', async () => {
    const element = await render('q-lineups', 'answer');
    const dots = [...element.querySelectorAll<HTMLElement>('.player__dot')];
    expect(dots[0].classList).toContain('player__dot--light-number');
    expect(dots[11].classList).toContain('player__dot--dark-number');
  });

  it('swaps the yellow hidden marker for the alternate one on a yellow shirt', async () => {
    const element = await render('q-lineups', 'question');
    const hidden = [...element.querySelectorAll('.player--hidden')];
    expect(
      hidden.map((player) =>
        player.classList.contains('player--alternate-marker'),
      ),
    ).toEqual([false, false, true]);
  });

  it('shows the list only on the Wymień answer', async () => {
    expect(
      (await render('q-list', 'question')).querySelector('.answers'),
    ).toBeNull();
    expect(
      (await render('q-list', 'answer')).querySelectorAll('.answers__item'),
    ).toHaveLength(2);
  });

  it('shows the player name next to the career on the Wojaże answer', async () => {
    const question = await render('q-career', 'question');
    expect(question.textContent).not.toContain('Jan Testowy');
    expect(question.textContent).toContain('2004–2005 · wyp.');
    const answer = await render('q-career', 'answer');
    expect(answer.querySelector('.answer-split')?.textContent).toContain(
      'Jan Testowy',
    );
  });

  it('shows a bad-data slide for an invalid question', async () => {
    const element = await render('q-invalid', 'question');
    expect(element.querySelector('.invalid')?.textContent).toContain(
      'oczekiwano liczby',
    );
  });
});
