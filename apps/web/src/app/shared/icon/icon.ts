import { Component, computed, input, ViewEncapsulation } from '@angular/core';

/**
 * A monochrome icon rendered from a cached SVG file under `/icons/`.
 *
 * The file is referenced through a CSS `mask`, not an `<img>`, so the glyph
 * takes its colour from `currentColor` (following the theme and accent) while
 * the browser and service worker still cache the underlying `.svg` like any
 * other static asset. `game-icons` is the app's default icon set; files live in
 * `apps/web/public/icons/**`.
 *
 * Usage: `<lh-icon name="climbing/rock" [size]="24" />` → `/icons/climbing/rock.svg`.
 */
@Component({
  selector: 'lh-icon',
  imports: [],
  template: '',
  host: {
    class: 'lh-icon',
    role: 'img',
    '[style.--lh-icon]': 'url()',
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
    '[attr.aria-label]': 'label() || null',
    '[attr.aria-hidden]': 'label() ? null : "true"',
  },
  styles: `
    .lh-icon {
      display: inline-block;
      flex: none;
      background-color: currentColor;
      -webkit-mask: var(--lh-icon) center / contain no-repeat;
      mask: var(--lh-icon) center / contain no-repeat;
    }
  `,
  encapsulation: ViewEncapsulation.None,
})
export class Icon {
  /** Path under `/icons/`, without extension, e.g. `climbing/rock`. */
  readonly name = input.required<string>();
  /** Square size in px. */
  readonly size = input(20);
  /** Accessible label; when empty the icon is decorative (aria-hidden). */
  readonly label = input('');

  protected readonly url = computed(() => `url("/icons/${this.name()}.svg")`);
}
