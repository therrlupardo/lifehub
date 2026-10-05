import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BackLink } from './back-link';

describe('BackLink', () => {
  it('links to the parent screen with its label', async () => {
    TestBed.configureTestingModule({
      imports: [BackLink],
      providers: [provideRouter([])],
    });
    const fixture = TestBed.createComponent(BackLink);
    fixture.componentRef.setInput('link', '/goals');
    fixture.componentRef.setInput('label', 'Cele');
    await fixture.whenStable();

    const anchor: HTMLAnchorElement = fixture.nativeElement.querySelector(
      '[data-testid="back-link"]',
    );
    expect(anchor.getAttribute('href')).toBe('/goals');
    expect(anchor.textContent?.trim()).toBe('Cele');
  });
});
