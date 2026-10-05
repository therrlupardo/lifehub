import { Component, input, ViewEncapsulation } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * "Back" link shown at the top of every sub-screen (one level below a nav
 * destination), e.g. `← Cele` on goal details.
 */
@Component({
  selector: 'lh-back-link',
  imports: [RouterLink],
  template: `
    <a class="lh-back-link" [routerLink]="link()" data-testid="back-link">
      <i class="pi pi-arrow-left" aria-hidden="true"></i>
      <span>{{ label() }}</span>
    </a>
  `,
  styleUrl: './back-link.scss',
  encapsulation: ViewEncapsulation.None,
})
export class BackLink {
  /** Parent screen to return to. */
  readonly link = input.required<string | readonly unknown[]>();
  /** Name of the parent screen, e.g. "Cele". */
  readonly label = input.required<string>();
}
