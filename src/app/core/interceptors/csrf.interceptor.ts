import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { switchMap } from 'rxjs';
import { CsrfService } from '@app/core/auth/csrf.service';
import { isAppApiRequest } from '@app/core/http/is-app-api-request';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const csrfInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isAppApiRequest(req.url) || req.headers.has('X-API-Key')) {
    return next(req);
  }

  const csrf = inject(CsrfService);

  if (!MUTATING_METHODS.has(req.method)) {
    return next(req.clone({ withCredentials: true }));
  }

  return csrf.ensureToken().pipe(
    switchMap((header) =>
      next(
        req.clone({
          withCredentials: true,
          setHeaders: { [header.name]: header.value },
        }),
      ),
    ),
  );
};
