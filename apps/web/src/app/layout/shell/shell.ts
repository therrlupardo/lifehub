import { Component, inject } from '@angular/core';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { AuthService } from '../../auth/auth.service';
import { PushDevice } from '../../notifications/push-device.service';
import { Icon } from '../../shared/icon/icon';
import { ThemeService } from '../theme.service';

/** One primary navigation destination. */
interface NavItem {
  label: string;
  icon: string; // PrimeIcons class, used when `svgIcon` is absent
  link: string;
  exact: boolean;
  svgIcon?: string; // file icon name under /icons/, e.g. climbing/mountain-climbing
}

/**
 * The "Kokpit" application shell (prototype 020/A): a left sidebar on desktop
 * that collapses to a bottom tab-bar on mobile, wrapping every authenticated
 * page via the router outlet.
 */
@Component({
  selector: 'lh-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ButtonModule, Icon],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly theme = inject(ThemeService);

  constructor() {
    // Ticket 006: a reminder subscription that silently died must be loud.
    inject(PushDevice).verifyOnStartup();
  }

  protected readonly nav: NavItem[] = [
    { label: 'Kokpit', icon: 'pi pi-home', link: '/', exact: true },
    // Annual goals management (#46): list, create/edit and details.
    { label: 'Cele', icon: 'pi pi-flag', link: '/goals', exact: false },
    // PROTOTYPE (issue #44) — climbing is now a category; adding a session lives
    // INSIDE it (button on the history screen), not as a top-level nav item.
    // Icon is a placeholder — the real category icon is one of the `climb`
    // candidates in the prototype. Revert to the real screen once a variant wins.
    {
      label: 'Wspinaczka',
      icon: 'pi pi-chart-bar',
      svgIcon: 'climbing/mountain-climbing',
      link: '/climbing/history',
      exact: false,
    },
    // Home-training module (Etap 2, ticket 003/012) — no dedicated icon set
    // yet, so this falls back to a PrimeIcon like the Kokpit entry does.
    {
      label: 'Trening',
      icon: 'pi pi-stopwatch',
      link: '/training/routines',
      exact: false,
    },
  ];

  protected logout(): void {
    this.auth
      .logout()
      .subscribe(() => void this.router.navigateByUrl('/login'));
  }
}
