import { SetMetadata } from '@nestjs/common';

/** Metadata key marking a route handler (or controller) as unauthenticated. */
export const IS_PUBLIC_KEY = 'isPublic';

/** Opt a handler out of the global {@link AuthGuard}. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
