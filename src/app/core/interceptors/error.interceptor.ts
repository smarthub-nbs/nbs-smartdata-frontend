import {
  HttpContextToken,
  HttpErrorResponse,
  HttpInterceptorFn,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { AuthService } from '@app/core/auth/auth.service';
import { isAppApiRequest } from '@app/core/http/is-app-api-request';

/** Set on the single retry after refresh. Not sent to the API. */
const AUTH_RETRY = new HttpContextToken<boolean>(() => false);

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (
        !(error instanceof HttpErrorResponse) ||
        error.status !== 401 ||
        !isAppApiRequest(req.url) ||
        req.headers.has('X-API-Key') ||
        req.context.get(AUTH_RETRY)
      ) {
        return throwError(() => error);
      }

      const session = hasSession(auth);

      if (
        isLoginEndpoint(req.url) ||
        isSessionProbe(req.method, req.url) ||
        isAuthEndpoint(req.url)
      ) {
        return throwError(() => error);
      }

      return auth.refreshAccessToken().pipe(
        switchMap((result) => {
          if (result.status === 'success') {
            return next(
              req.clone({
                context: req.context.set(AUTH_RETRY, true),
                setHeaders: { Authorization: `Bearer ${result.access}` },
              }),
            );
          }

          if (result.status === 'unauthorized' && session) {
            auth.signOut({ returnUrl: router.url });
          }
          return throwError(() => error);
        }),
      );
    }),
  );
};

function hasSession(auth: AuthService): boolean {
  return auth.getAccessToken() !== null || auth.isAuthenticated();
}

function isLoginEndpoint(url: string): boolean {
  return url.includes('/v1/auth/login/');
}

/** Session restore already refreshes after a failed profile read. */
function isSessionProbe(method: string, url: string): boolean {
  return method === 'GET' && url.includes('/v1/auth/me/');
}

function isAuthEndpoint(url: string): boolean {
  return url.includes('/v1/auth/refresh/') || url.includes('/v1/auth/logout/');
}
