import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { GoalState, GoalView } from '@lifehub/domain';
import { makeGoalView } from '../goal-view.fixture';
import { GoalTile } from './goal-tile';

function makeGoal(overrides: Partial<GoalState> = {}): GoalView {
  const goal = makeGoalView();
  return { ...goal, state: { ...goal.state, ...overrides } };
}

describe('GoalTile', () => {
  function render(goal: GoalView): ComponentFixture<GoalTile> {
    const fixture = TestBed.createComponent(GoalTile);
    fixture.componentRef.setInput('goal', goal);
    return fixture;
  }

  function el(fixture: ComponentFixture<GoalTile>, testid: string) {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      `[data-testid="${testid}"]`,
    );
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GoalTile],
    }).compileComponents();
  });

  it('renders current over target', async () => {
    const fixture = render(makeGoal());
    await fixture.whenStable();
    const value = el(fixture, 'tile-value');
    expect(value?.textContent).toContain('40');
    expect(value?.textContent).toContain('100');
  });

  it('shows the achieved badge for an achieved THRESHOLD goal', async () => {
    const fixture = render(makeGoal({ target: 7, current: 8, achieved: true }));
    await fixture.whenStable();
    expect(el(fixture, 'achieved-badge')).toBeTruthy();
  });

  it('renders a zero current when the goal has no contributions', async () => {
    const fixture = render(makeGoal({ current: null }));
    await fixture.whenStable();
    expect(el(fixture, 'tile-value')?.textContent).toContain('0');
  });

  it('renders grade labels instead of ranks for a grade goal', async () => {
    const fixture = render({
      ...makeGoal({ target: 12, current: 11 }),
      sourceKey: 'climbing.maxGrade',
      shape: 'THRESHOLD',
      display: { target: '7a', current: '6b+' },
    });
    await fixture.whenStable();
    const value = el(fixture, 'tile-value')?.textContent ?? '';
    expect(value).toContain('6b+');
    expect(value).toContain('7a');
    expect(value).not.toContain('12');
  });

  it('renders attendance percentages and the day count for a CALENDAR goal', async () => {
    // 312 of 358 elapsed days against 95% → target 340.1.
    const fixture = render({
      ...makeGoal({ target: 0.95 * 358, current: 312 }),
      sourceKey: 'training.qualifiedDays',
      params: { type: 'stretching' },
      targetKind: 'CALENDAR',
      targetValue: null,
      targetFactor: 0.95,
    });
    await fixture.whenStable();
    const value = el(fixture, 'tile-value')?.textContent ?? '';
    expect(value).toContain('87%');
    expect(value).toContain('95%');
    expect(el(fixture, 'tile-detail')?.textContent).toContain('312/358 dni');
  });
});
