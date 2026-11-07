import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FilterChips } from './filter-chips';

const OPTIONS = [
  { value: 'neck', label: 'Szyja' },
  { value: 'back', label: 'Plecy' },
  { value: 'calves', label: 'Łydki i stopy' },
];

describe('FilterChips', () => {
  let fixture: ComponentFixture<FilterChips>;
  let changes: (readonly string[])[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FilterChips],
    }).compileComponents();
    fixture = TestBed.createComponent(FilterChips);
    fixture.componentRef.setInput('options', OPTIONS);
    fixture.componentRef.setInput('ariaLabel', 'Partia ciała');
    fixture.componentRef.setInput('testId', 'chips');
    changes = [];
    fixture.componentInstance.selected.subscribe((selected) =>
      changes.push(selected),
    );
  });

  async function click(testid: string): Promise<void> {
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>(`[data-testid="${testid}"]`)
      ?.click();
    await fixture.whenStable();
  }

  function pressed(testid: string): string | null | undefined {
    return (fixture.nativeElement as HTMLElement)
      .querySelector(`[data-testid="${testid}"]`)
      ?.getAttribute('aria-pressed');
  }

  it('single mode: a chip replaces the selection, a second click clears it', async () => {
    fixture.componentRef.setInput('allLabel', 'Wszystkie');
    await fixture.whenStable();
    expect(pressed('chips-all')).toBe('true');

    await click('chips-back');
    await click('chips-calves');
    expect(pressed('chips-calves')).toBe('true');
    expect(pressed('chips-back')).toBe('false');
    expect(pressed('chips-all')).toBe('false');
    await click('chips-calves');

    expect(changes).toEqual([['back'], ['calves'], []]);
  });

  it('"all" chip clears the selection', async () => {
    fixture.componentRef.setInput('allLabel', 'Wszystkie');
    fixture.componentRef.setInput('selected', ['back']);
    await fixture.whenStable();

    await click('chips-all');

    expect(changes).toEqual([[]]);
  });

  it('multiple mode: toggles chips, keeping the options order', async () => {
    fixture.componentRef.setInput('multiple', true);
    await fixture.whenStable();
    expect(pressed('chips-all')).toBeUndefined();

    await click('chips-calves');
    await click('chips-neck');
    await click('chips-calves');

    expect(changes).toEqual([['calves'], ['neck', 'calves'], ['neck']]);
  });
});
