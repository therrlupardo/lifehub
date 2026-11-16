import type { HttpRequest } from '@angular/common/http';
import type {
  HttpTestingController,
  RequestMatch,
  TestRequest,
} from '@angular/common/http/testing';

// Test-only helper shared by the goal-details specs.

const MAX_ATTEMPTS = 50;

/**
 * Waits (macrotask by macrotask) until a request matching `match` is issued,
 * then returns it. Resources fire their requests from effects and keep the
 * fixture unstable while pending, so `whenStable()` cannot be awaited first.
 * Falls back to `expectOne`, which fails with a descriptive message.
 */
export async function awaitRequest(
  httpMock: HttpTestingController,
  match: string | RequestMatch | ((request: HttpRequest<unknown>) => boolean),
): Promise<TestRequest> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const [request] = httpMock.match(match);
    if (request) return request;
    await new Promise((resolve) => setTimeout(resolve));
  }
  return httpMock.expectOne(match);
}
