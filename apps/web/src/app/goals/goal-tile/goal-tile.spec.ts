import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GoalWithState } from '../goals';
import { GoalTile } from './goal-tile';

function makeGoal(
  overrides: Partial<GoalWithState['state']> = {},
): GoalWithState {
  return {
    id: 'goal-1',
    name: 'Przejścia 6a w 2026',
    state: {
      target: 100,
      current: 40,
      achieved: false,
      pace: {
        asOf: new Date('2026-07-01T00:00:00Z'),
        currentToDate: 40,
        expected: 50,
        delta: -10,
      },
      ...overrides,
    },
  };
}

describe('GoalTile', () => {
  function render(goal: GoalWithState): ComponentFixture<GoalTile> {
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

  it('shows a behind-pace message when delta is negative', async () => {
    const fixture = render(makeGoal());
    await fixture.whenStable();
    const pace = el(fixture, 'pace');
    expect(pace?.textContent).toContain('Za planem o 10');
    expect(pace?.classList).toContain('lh-tile__pace--behind');
  });

  it('shows an ahead-pace message when delta is positive', async () => {
    const fixture = render(
      makeGoal({
        current: 70,
        pace: {
          asOf: new Date(),
          currentToDate: 70,
          expected: 50,
          delta: 20,
        },
      }),
    );
    await fixture.whenStable();
    const pace = el(fixture, 'pace');
    expect(pace?.textContent).toContain('Przed planem o 20');
    expect(pace?.classList).toContain('lh-tile__pace--ahead');
  });

  it('shows the achieved badge and hides pace for a THRESHOLD goal', async () => {
    const fixture = render(
      makeGoal({ target: 7, current: 8, achieved: true, pace: null }),
    );
    await fixture.whenStable();
    expect(el(fixture, 'achieved-badge')).toBeTruthy();
    expect(el(fixture, 'pace')).toBeNull();
  });

  it('renders a zero current when the goal has no contributions', async () => {
    const fixture = render(makeGoal({ current: null, pace: null }));
    await fixture.whenStable();
    expect(el(fixture, 'tile-value')?.textContent).toContain('0');
  });
});
