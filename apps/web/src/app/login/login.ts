import { Component, inject, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { Router } from '@angular/router';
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
    this.auth.login(password).subscribe((ok) => {
      this.submitting.set(false);
      if (ok) {
        void this.router.navigateByUrl('/');
      } else {
        this.error.set(true);
        this.model.set({ password: '' });
      }
    });
  }
}
