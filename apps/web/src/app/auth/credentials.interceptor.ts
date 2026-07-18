import { HttpInterceptorFn } from '@angular/common/http';

/**
 * Send the session cookie on every request. The dev server proxies `/api` to
 * the backend (see proxy.conf.json), so requests are same-origin; in prod the
 * app and API share an origin behind the tunnel.
 */
export const credentialsInterceptor: HttpInterceptorFn = (req, next) =>
  next(req.clone({ withCredentials: true }));
