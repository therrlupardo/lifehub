import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { StackCheck } from './stack-check/stack-check';

@Component({
  imports: [StackCheck, RouterModule],
  selector: 'lh-root',
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected title = 'web';
}
