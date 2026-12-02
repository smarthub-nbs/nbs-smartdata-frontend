import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { AuthService } from '@app/core/auth/auth.service';
import { isAppApiRequest } from '@app/core/http/is-app-api-request';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (
        !(error instanceof HttpErrorResponse) ||
        error.status !== 401 ||
        !isAppApiRequest(req.url) ||
        req.headers.has('X-API-Key')
      ) {
        return throwError(() => error);
      }

      const session = hasSession(auth);

      if (isLoginEndpoint(req.url) || isSessionProbe(req.method, req.url)) {
        return throwError(() => error);
      }

      if (isAuthEndpoint(req.url)) {
        if (session) {
          auth.signOut({ returnUrl: router.url });
        }
        return throwError(() => error);
      }

      return auth.refreshAccessToken().pipe(
        switchMap((token) => {
          if (!token) {
            if (session) {
              auth.signOut({ returnUrl: router.url });
            }
            return throwError(() => error);
          }

          return next(
            req.clone({
              setHeaders: { Authorization: `Bearer ${token}` },
            }),
          );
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
