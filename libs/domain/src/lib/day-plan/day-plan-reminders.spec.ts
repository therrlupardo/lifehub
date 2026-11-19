import { eveningPlanningText, morningReviewText } from './day-plan-reminders';

const titles = (count: number) =>
  Array.from({ length: count }, (_, index) => `Zadanie ${index + 1}`);

describe('morningReviewText', () => {
  it('sends nothing when there is nothing to do', () => {
    expect(morningReviewText([])).toBeNull();
  });

  it('counts the Zadania with the right Polish form', () => {
    expect(morningReviewText(titles(1))?.title).toBe('Dziś: 1 zadanie');
    expect(morningReviewText(titles(3))?.title).toBe('Dziś: 3 zadania');
    expect(morningReviewText(titles(5))?.title).toBe('Dziś: 5 zadań');
    expect(morningReviewText(titles(22))?.title).toBe('Dziś: 22 zadania');
  });

  it('lists every title when there are at most 7', () => {
    expect(morningReviewText(['Zakupy', 'Trening'])?.body).toBe(
      'Zakupy\nTrening',
    );
    expect(morningReviewText(titles(7))?.body.split('\n')).toEqual(titles(7));
  });

  it('folds the titles after the 7th into "+N więcej"', () => {
    expect(morningReviewText(titles(10))).toEqual({
      title: 'Dziś: 10 zadań',
      body: [...titles(7), '+3 więcej'].join('\n'),
    });
  });
});

describe('eveningPlanningText', () => {
  it('asks to plan tomorrow', () => {
    expect(eveningPlanningText(0)).toEqual({
      title: 'Ułóż plan na jutro',
      body: '',
    });
  });

  it('adds the Nadrobienie count, declined', () => {
    expect(eveningPlanningText(1).body).toBe('1 zadanie do nadrobienia');
    expect(eveningPlanningText(2).body).toBe('2 zadania do nadrobienia');
    expect(eveningPlanningText(5).body).toBe('5 zadań do nadrobienia');
  });
});
