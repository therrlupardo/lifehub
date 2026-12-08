import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TitleFrame } from '../frames/title-frame';
import { Stage } from '../stage/stage';

/** `/` bez sluga — bez listy quizów (#138). */
@Component({
  selector: 'quiz-not-found-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Stage, TitleFrame],
  template: `<quiz-stage
    ><quiz-title-frame title="Nie ma takiego quizu"
  /></quiz-stage>`,
})
export class NotFoundScreen {}
