import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ContributionView } from '@lifehub/domain';
import { GoalContributions } from './goal-contributions';

const contribution = (
  overrides: Partial<ContributionView> = {},
): ContributionView => ({
  ref: 'ref-1',
  eventDate: '2026-03-01T10:00:00Z',
  value: 3,
  kind: 'auto',
  label: null,
  sessionId: null,
  ...overrides,
});

describe('GoalContributions', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GoalContributions],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  async function render(
    contributions: ContributionView[],
  ): Promise<HTMLElement> {
    const fixture: ComponentFixture<GoalContributions> =
      TestBed.createComponent(GoalContributions);
    fixture.componentRef.setInput('contributions', contributions);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the empty state without contributions', async () => {
    const element = await render([]);
    expect(
      element.querySelector('[data-testid="contributions-empty"]')?.textContent,
    ).toContain('Brak wkładów w tym roku');
  });

  it('renders one header per day with its contributions', async () => {
    const element = await render([
      contribution({ ref: 'a', eventDate: '2026-03-01T08:00:00Z' }),
      contribution({ ref: 'b', eventDate: '2026-03-01T15:00:00Z' }),
      contribution({ ref: 'c', eventDate: '2026-03-04T15:00:00Z' }),
    ]);
    const days = element.querySelectorAll('[data-testid="contribution-day"]');
    expect(days).toHaveLength(2);
    expect(days[0].textContent).toContain('4 marca 2026');
    expect(
      days[1].querySelectorAll('[data-testid="contribution"]'),
    ).toHaveLength(2);
  });

  it('shows the grade label instead of the rank for grade contributions', async () => {
    const element = await render([contribution({ value: 14, label: '7a' })]);
    expect(
      element
        .querySelector('[data-testid="contribution-value"]')
        ?.textContent?.trim(),
    ).toBe('7a');
  });

  it('links an automatic contribution to its climbing session', async () => {
    const element = await render([contribution({ sessionId: 'session-9' })]);
    const link = element.querySelector<HTMLAnchorElement>(
      '[data-testid="contribution-session-link"]',
    );
    expect(link?.getAttribute('href')).toBe(
      '/climbing/history?session=session-9',
    );
  });

  it('does not link a manual contribution', async () => {
    const element = await render([contribution({ kind: 'manual' })]);
    expect(
      element.querySelector('[data-testid="contribution-session-link"]'),
    ).toBeNull();
    expect(element.textContent).toContain('Wpis ręczny');
  });
});
