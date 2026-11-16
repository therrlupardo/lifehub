import { countWithNoun } from './polish-plural';

const TASK_FORMS = { one: 'zadanie', few: 'zadania', many: 'zadań' };

describe('countWithNoun', () => {
  it.each([
    [1, '1 zadanie'],
    [2, '2 zadania'],
    [4, '4 zadania'],
    [5, '5 zadań'],
    [12, '12 zadań'],
    [14, '14 zadań'],
    [22, '22 zadania'],
    [25, '25 zadań'],
    [0, '0 zadań'],
  ])('declines %i as "%s"', (count, expected) => {
    expect(countWithNoun(count, TASK_FORMS)).toBe(expected);
  });
});
