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
    const button = compiled.querySelector('[data-testid="reset-button"] button');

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

    expect(
      compiled.querySelector('[data-testid="greeting"]')?.textContent,
    ).toContain('Type your name');

    input!.value = 'Ada';
    input!.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(
      compiled.querySelector('[data-testid="greeting"]')?.textContent,
    ).toContain('Hello, Ada!');
  });
});
