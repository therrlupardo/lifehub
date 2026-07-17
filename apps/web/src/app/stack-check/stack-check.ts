import { Component, computed, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputTextModule } from 'primeng/inputtext';

@Component({
  selector: 'lh-stack-check',
  imports: [ButtonModule, CardModule, InputTextModule, FormField],
  templateUrl: './stack-check.html',
})
export class StackCheck {
  protected readonly model = signal({ name: '' });
  protected readonly nameForm = form(this.model);

  protected readonly greeting = computed(() => {
    const name = this.nameForm.name().value().trim();
    return name ? `Hello, ${name}!` : 'Type your name to say hello.';
  });

  protected reset(): void {
    this.model.set({ name: '' });
  }
}
