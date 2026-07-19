import type { Request } from 'express';

/** The authenticated user attached to the request by {@link AuthGuard}. */
export interface RequestUser {
  id: string;
}

/** An Express request that may carry the authenticated user (set by {@link AuthGuard}). */
export type AuthenticatedRequest = Request & { user?: RequestUser };
