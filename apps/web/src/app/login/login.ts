import { Component, inject, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputTextModule } from 'primeng/inputtext';
import { AuthService } from '../auth/auth.service';

@Component({
  selector: 'lh-login',
  imports: [ButtonModule, CardModule, InputTextModule, FormField],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly model = signal({ password: '' });
  protected readonly loginForm = form(this.model);

  protected readonly submitting = signal(false);
  protected readonly error = signal(false);

  protected submit(): void {
    const password = this.loginForm.password().value();
    if (!password || this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.error.set(false);
    this.auth.login(password).subscribe({
      next: (ok) => {
        this.submitting.set(false);
        if (ok) {
          void this.router.navigateByUrl(this.returnUrl());
        } else {
          this.error.set(true);
          this.model.set({ password: '' });
        }
      },
      // No connection / server error: the error interceptor already toasts it.
      error: (error: unknown) => {
        console.warn('[login] signing in failed', error);
        this.submitting.set(false);
      },
    });
  }

  /**
   * Where to go after signing in: the `returnUrl` set by the guard or the
   * error interceptor, accepted only as an in-app path (no `//host` hop).
   */
  private returnUrl(): string {
    const url = this.route.snapshot.queryParamMap.get('returnUrl');
    return url?.startsWith('/') && !url.startsWith('//') ? url : '/';
  }
}
