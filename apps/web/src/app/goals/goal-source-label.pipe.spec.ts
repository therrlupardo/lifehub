import { GoalSourceLabelPipe } from './goal-source-label.pipe';

describe('GoalSourceLabelPipe', () => {
  const pipe = new GoalSourceLabelPipe();

  it('maps every source to its Polish label', () => {
    expect(pipe.transform('manual')).toBe('Inne cele');
    expect(pipe.transform('climbing.sessions')).toBe('Sesje wspinaczkowe');
    expect(pipe.transform('climbing.ascents')).toBe('Przejścia');
    expect(pipe.transform('climbing.maxGrade')).toBe('Najtrudniejszy stopień');
  });
});
