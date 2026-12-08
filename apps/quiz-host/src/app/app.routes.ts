import { Route, UrlMatchResult, UrlSegment } from '@angular/router';
import { NotFoundScreen } from './quiz/not-found-screen';
import { QuizScreen } from './quiz/quiz-screen';

/** `/<slug>` i wszystko pod nim trafia do ekranu quizu, który sam czyta pozycję z segmentów. */
function quizMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  return segments.length === 0
    ? null
    : { consumed: segments, posParams: { slug: segments[0] } };
}

export const appRoutes: Route[] = [
  { matcher: quizMatcher, component: QuizScreen },
  { path: '**', component: NotFoundScreen },
];
