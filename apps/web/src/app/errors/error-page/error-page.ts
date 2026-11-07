import { Component, inject, ViewEncapsulation } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

/** What an error page says; set as the route's `data`. */
export interface ErrorPageData {
  /** PrimeIcons class, e.g. `pi pi-lock`. */
  icon: string;
  title: string;
  message: string;
}

/**
 * Full-page error state inside the shell (#93): access denied (403) and not
 * found (unknown URL, or a 404 for the resource the route is about). The
 * content comes from the route data, so both pages share one component.
 */
@Component({
  selector: 'lh-error-page',
  imports: [RouterLink],
  template: `
    <section class="lh-error-page" data-testid="error-page">
      <i class="lh-error-page__icon" [class]="page.icon" aria-hidden="true"></i>
      <h1 class="lh-error-page__title">{{ page.title }}</h1>
      <p class="lh-error-page__message">{{ page.message }}</p>
      <a
        class="lh-action lh-action--primary"
        routerLink="/"
        data-testid="error-home"
      >
        <i class="pi pi-home" aria-hidden="true"></i> Wróć do kokpitu
      </a>
    </section>
  `,
  styleUrl: './error-page.scss',
  encapsulation: ViewEncapsulation.None,
})
export class ErrorPage {
  protected readonly page = inject(ActivatedRoute).snapshot
    .data as ErrorPageData;
}
