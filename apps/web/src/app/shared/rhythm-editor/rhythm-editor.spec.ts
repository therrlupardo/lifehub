import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import type { Rhythm } from '@lifehub/domain';
import { RhythmEditor } from './rhythm-editor';

function latest(changes: Rhythm[]): Rhythm | undefined {
  return changes[changes.length - 1];
}

describe('RhythmEditor', () => {
  async function render(
    value: Rhythm,
  ): Promise<{ fixture: ComponentFixture<RhythmEditor>; changes: Rhythm[] }> {
    await TestBed.configureTestingModule({
      imports: [RhythmEditor],
      providers: [provideNoopAnimations()],
    }).compileComponents();
    const fixture = TestBed.createComponent(RhythmEditor);
    fixture.componentRef.setInput('value', value);
    const changes: Rhythm[] = [];
    fixture.componentInstance.value.subscribe((rhythm) => changes.push(rhythm));
    await fixture.whenStable();
    return { fixture, changes };
  }

  function root(fixture: ComponentFixture<RhythmEditor>): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function click(
    fixture: ComponentFixture<RhythmEditor>,
    testid: string,
  ): Promise<void> {
    root(fixture)
      .querySelector<HTMLButtonElement>(`[data-testid="${testid}"]`)
      ?.click();
    await fixture.whenStable();
  }

  async function pickType(
    fixture: ComponentFixture<RhythmEditor>,
    label: string,
  ): Promise<void> {
    const option = [
      ...root(fixture).querySelectorAll<HTMLElement>(
        '[data-testid="rhythm-type"] .p-togglebutton',
      ),
    ].find((button) => button.textContent?.trim() === label);
    option?.click();
    await fixture.whenStable();
  }

  it('shows the month grid of 1–31 plus "ostatni" and picks the last day', async () => {
    const { fixture, changes } = await render({ type: 'daily' });

    await pickType(fixture, 'Dni miesiąca');
    const days = root(fixture).querySelectorAll(
      '[data-testid="rhythm-month-days"] button',
    );
    expect(days).toHaveLength(32);
    expect(latest(changes)).toEqual({ type: 'monthDays', days: [1] });

    await click(fixture, 'rhythm-month-day-last');
    await click(fixture, 'rhythm-month-day-15');
    expect(latest(changes)).toEqual({
      type: 'monthDays',
      days: [1, 15, 'last'],
    });
  });

  it('toggles weekdays in week order and marks them pressed', async () => {
    const { fixture, changes } = await render({
      type: 'weekdays',
      weekdays: [4],
    });

    await click(fixture, 'rhythm-weekday-0');
    await click(fixture, 'rhythm-weekday-4');
    await click(fixture, 'rhythm-weekday-2');

    expect(latest(changes)).toEqual({ type: 'weekdays', weekdays: [0, 2] });
    expect(
      root(fixture)
        .querySelector('[data-testid="rhythm-weekday-2"]')
        ?.getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('restores the picked days after switching to another type and back', async () => {
    const { fixture, changes } = await render({
      type: 'weekdays',
      weekdays: [1, 3],
    });

    await pickType(fixture, 'Codziennie');
    expect(latest(changes)).toEqual({ type: 'daily' });
    expect(
      root(fixture).querySelector('[data-testid="rhythm-weekdays"]'),
    ).toBeNull();

    await pickType(fixture, 'Dni tygodnia');
    expect(latest(changes)).toEqual({ type: 'weekdays', weekdays: [1, 3] });
  });
});
