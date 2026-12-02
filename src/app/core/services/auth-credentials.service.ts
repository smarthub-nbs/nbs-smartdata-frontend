import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { ApiError } from '@app/core/models/api-error.model';
import { ApiService } from '@app/core/services/api.service';
import { fieldErrorsFromApi } from '@app/core/utils/api-field-errors.util';
import type { AuthError } from '@app/core/services/auth.service';

interface CurrentUserResponse {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  is_verified: boolean;
  is_staff: boolean;
  is_superuser: boolean;
  roles: string[];
}

@Injectable({ providedIn: 'root' })
export class AuthCredentialsService {
  private readonly api = inject(ApiService);

  updateProfile(
    update: { name?: string; email?: string },
    signedIn: boolean,
    onUser: (user: CurrentUserResponse) => void,
  ): Observable<AuthError | null> {
    if (!signedIn) {
      return of({ message: 'You are not signed in.' });
    }

    const payload: Record<string, string> = {};
    if (update.name !== undefined) {
      const { firstName, lastName } = splitName(update.name);
      payload['first_name'] = firstName;
      payload['last_name'] = lastName;
    }
    if (update.email !== undefined) {
      payload['email'] = update.email.trim();
    }

    return this.api.patch<CurrentUserResponse>('/v1/auth/me/', payload).pipe(
      tap((user) => onUser(user)),
      map(() => null),
      catchError((error: unknown) =>
        of({
          message: messageFrom(error, 'Could not update profile.'),
          fieldErrors: fieldErrorsFromApi(error, {
            email: 'email',
            first_name: 'name',
            last_name: 'name',
          }),
        }),
      ),
    );
  }

  changePassword(
    currentPassword: string,
    newPassword: string,
  ): Observable<AuthError | null> {
    return this.api
      .post<unknown>('/v1/auth/password/change/', {
        current_password: currentPassword,
        new_password: newPassword,
      })
      .pipe(
        map(() => null),
        catchError((error: unknown) =>
          of({
            message: messageFrom(error, 'Could not change password.'),
            fieldErrors: fieldErrorsFromApi(error, {
              current_password: 'currentPassword',
              new_password: 'newPassword',
            }),
          }),
        ),
      );
  }

  requestPasswordReset(email: string): Observable<AuthError | null> {
    return this.api
      .post<unknown>('/v1/auth/password/reset/request/', {
        email: email.trim(),
      })
      .pipe(
        map(() => null),
        catchError((error: unknown) =>
          of({
            message: messageFrom(error, 'Could not request password reset.'),
          }),
        ),
      );
  }

  confirmPasswordReset(
    token: string,
    newPassword: string,
  ): Observable<AuthError | null> {
    return this.api
      .post<unknown>('/v1/auth/password/reset/confirm/', {
        token,
        new_password: newPassword,
      })
      .pipe(
        map(() => null),
        catchError((error: unknown) =>
          of({ message: messageFrom(error, 'Could not reset password.') }),
        ),
      );
  }

  requestEmailVerification(): Observable<AuthError | null> {
    return this.api.post<unknown>('/v1/auth/email/verify/request/', {}).pipe(
      map(() => null),
      catchError((error: unknown) =>
        of({
          message: messageFrom(error, 'Could not send verification email.'),
        }),
      ),
    );
  }

  confirmEmailVerification(
    token: string,
    signedIn: boolean,
    onUser: (user: CurrentUserResponse) => void,
  ): Observable<AuthError | null> {
    return this.api
      .post<CurrentUserResponse>('/v1/auth/email/verify/confirm/', { token })
      .pipe(
        tap((user) => {
          if (signedIn) {
            onUser(user);
          }
        }),
        map(() => null),
        catchError((error: unknown) =>
          of({ message: messageFrom(error, 'Could not verify email.') }),
        ),
      );
  }
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = parts.shift() ?? '';
  return { firstName, lastName: parts.join(' ') };
}

function messageFrom(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return error.message || fallback;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
