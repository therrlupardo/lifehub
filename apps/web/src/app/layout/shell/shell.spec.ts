import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { SwPush } from '@angular/service-worker';
import { MessageService } from 'primeng/api';
import { NEVER } from 'rxjs';
import { Shell } from './shell';

describe('Shell', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Shell],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
        // Dev/test builds have no service worker — push is unsupported.
        {
          provide: SwPush,
          useValue: { isEnabled: false, subscription: NEVER },
        },
      ],
    }).compileComponents();
  });

  it('renders the primary navigation and a router outlet', async () => {
    const fixture = TestBed.createComponent(Shell);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('[data-testid="nav-/"]')).toBeTruthy();
    // Climbing is a category; adding a session lives inside its screen (#44).
    expect(
      compiled.querySelector('[data-testid="nav-/climbing/history"]'),
    ).toBeTruthy();
    // Annual goals management (#46).
    expect(compiled.querySelector('[data-testid="nav-/goals"]')).toBeTruthy();
    expect(compiled.querySelector('router-outlet')).toBeTruthy();
  });
});
