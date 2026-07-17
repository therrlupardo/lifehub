import { TestBed } from '@angular/core/testing';
import { StackCheck } from './stack-check';

describe('StackCheck', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StackCheck],
    }).compileComponents();
  });

  it('renders the PrimeNG button and card header', async () => {
    const fixture = TestBed.createComponent(StackCheck);
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const button = compiled.querySelector(
      '[data-testid="reset-button"] button',
    );

    expect(compiled.querySelector('.p-card')).toBeTruthy();
    expect(button).toBeTruthy();
    expect(button?.textContent).toContain('Reset');
  });

  it('updates the echoed greeting when the signal-form field changes', async () => {
    const fixture = TestBed.createComponent(StackCheck);
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const input = compiled.querySelector<HTMLInputElement>(
      '[data-testid="name-input"]',
    );
    expect(input).toBeTruthy();
    if (!input) throw new Error('name input not found');

    expect(
      compiled.querySelector('[data-testid="greeting"]')?.textContent,
    ).toContain('Type your name');

    input.value = 'Ada';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(
      compiled.querySelector('[data-testid="greeting"]')?.textContent,
    ).toContain('Hello, Ada!');
  });

  it('clears the greeting and input when the Reset button is clicked', async () => {
    const fixture = TestBed.createComponent(StackCheck);
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const input = compiled.querySelector<HTMLInputElement>(
      '[data-testid="name-input"]',
    );
    expect(input).toBeTruthy();
    if (!input) throw new Error('name input not found');

    input.value = 'Grace';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(
      compiled.querySelector('[data-testid="greeting"]')?.textContent,
    ).toContain('Hello, Grace!');

    const resetButton = compiled.querySelector<HTMLButtonElement>(
      '[data-testid="reset-button"] button',
    );
    expect(resetButton).toBeTruthy();
    if (!resetButton) throw new Error('reset button not found');

    resetButton.click();
    await fixture.whenStable();

    expect(
      compiled.querySelector('[data-testid="greeting"]')?.textContent,
    ).toContain('Type your name');
    expect(
      compiled.querySelector<HTMLInputElement>('[data-testid="name-input"]')
        ?.value,
    ).toBe('');
  });
});
