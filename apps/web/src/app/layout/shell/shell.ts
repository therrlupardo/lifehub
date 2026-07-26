import { Component, inject } from '@angular/core';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { AuthService } from '../../auth/auth.service';
import { ThemeService } from '../theme.service';

/** One primary navigation destination. */
interface NavItem {
  label: string;
  icon: string;
  link: string;
  exact: boolean;
}

/**
 * The "Kokpit" application shell (prototype 020/A): a left sidebar on desktop
 * that collapses to a bottom tab-bar on mobile, wrapping every authenticated
 * page via the router outlet.
 */
@Component({
  selector: 'lh-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ButtonModule],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly theme = inject(ThemeService);

  protected readonly nav: NavItem[] = [
    { label: 'Kokpit', icon: 'pi pi-home', link: '/', exact: true },
    {
      label: 'Nowa sesja',
      icon: 'pi pi-plus',
      link: '/climbing/new',
      exact: false,
    },
  ];

  protected logout(): void {
    this.auth
      .logout()
      .subscribe(() => void this.router.navigateByUrl('/login'));
  }
}
