import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { AuthService } from '@app/core/services/auth.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const auth = inject(AuthService);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) {
        return throwError(() => error);
      }

      const session = hasSession(auth);

      if (isLoginEndpoint(req.url)) {
        return throwError(() => error);
      }

      if (isAuthEndpoint(req.url)) {
        if (session) {
          auth.signOut();
          void router.navigate(['/login'], {
            queryParams: { returnUrl: router.url },
          });
        }
        return throwError(() => error);
      }

      return auth.refreshAccessToken().pipe(
        switchMap((token) => {
          if (!token) {
            if (session) {
              auth.signOut();
              void router.navigate(['/login'], {
                queryParams: { returnUrl: router.url },
              });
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

function isAuthEndpoint(url: string): boolean {
  return url.includes('/v1/auth/refresh/') || url.includes('/v1/auth/logout/');
}
