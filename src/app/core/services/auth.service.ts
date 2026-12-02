import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  DestroyRef,
  Injectable,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import {
  Observable,
  catchError,
  map,
  of,
  shareReplay,
  switchMap,
  tap,
} from 'rxjs';
import { UserProfile, UserRole } from '@app/core/models/user.model';
import { CsrfService } from '@app/core/services/csrf.service';
import { ToastService } from '@app/core/services/toast.service';
import { roleFromApi } from '@app/core/auth/auth-role';
import { AuthCredentialsService } from '@app/core/services/auth-credentials.service';
import { environment } from '@env/environment';

export interface AuthError {
  message: string;
  fieldErrors?: Record<string, string>;
}

export interface SignOutOptions {
  reason?: 'idle';
  returnUrl?: string;
}

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

interface LoginResponse {
  access: string;
  /** Present only for legacy clients; refresh is HttpOnly-cookie based. */
  refresh?: string;
}

interface RefreshResponse {
  access: string;
}

interface RegisterRequest {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
}

interface RegisterResponse {
  access: string;
  refresh?: string;
}

interface CsrfResponse {
  csrf_token: string;
  header_name: string;
}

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

const USER_KEY = 'nbs_user';
const LEGACY_ACCESS_TOKEN_KEY = 'nbs_access_token';
const LEGACY_REFRESH_TOKEN_KEY = 'nbs_refresh_token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly csrf = inject(CsrfService);
  private readonly credentials = inject(AuthCredentialsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly currentUser = signal<UserProfile | null>(this.readUser());
  private readonly accessToken = signal<string | null>(null);
  private readonly sessionActive = signal(false);
  private refreshInFlight: Observable<string | null> | null = null;

  readonly user = this.currentUser.asReadonly();
  readonly isAuthenticated = computed(
    () => this.sessionActive() && this.currentUser() !== null,
  );
  readonly isAdmin = computed(() => this.currentUser()?.role === 'admin');

  readonly canReviewDatasets = computed(
    () => this.currentUser()?.role === 'admin',
  );
  readonly canPublishDatasets = this.canReviewDatasets;
  readonly canSeeAllDatasets = this.canReviewDatasets;

  readonly canManageOwnDatasets = computed(
    () =>
      this.currentUser()?.role === 'admin' ||
      this.currentUser()?.role === 'publisher',
  );

  readonly canManageApiKeys = computed(
    () =>
      this.currentUser()?.role === 'admin' ||
      this.currentUser()?.role === 'developer',
  );

  hasRole(...roles: UserRole[]): boolean {
    const user = this.currentUser();
    return user !== null && roles.includes(user.role);
  }

  signInWithPassword(
    username: string,
    password: string,
  ): Observable<AuthError | null> {
    return this.withCsrf((headers) =>
      this.http.post<ApiEnvelope<LoginResponse>>(
        `${environment.apiBaseUrl}/v1/auth/login/`,
        {
          email: username.trim(),
          password,
        },
        { headers, withCredentials: true },
      ),
    ).pipe(
      tap((response) => this.saveTokens(response.data)),
      switchMap(() => this.fetchCurrentUser()),
      map(() => null),
      catchError((error: unknown) =>
        of({ message: this.resolveErrorMessage(error, 'Sign in failed.') }),
      ),
    );
  }

  signInWithGoogle(accessToken: string): Observable<AuthError | null> {
    return this.withCsrf((headers) =>
      this.http.post<ApiEnvelope<LoginResponse>>(
        `${environment.apiBaseUrl}/v1/auth/social/google/`,
        { access_token: accessToken },
        { headers, withCredentials: true },
      ),
    ).pipe(
      tap((response) => this.saveTokens(response.data)),
      switchMap(() => this.fetchCurrentUser()),
      map(() => null),
      catchError((error: unknown) =>
        of({
          message: this.resolveErrorMessage(error, 'Google sign-in failed.'),
        }),
      ),
    );
  }

  signInWithGitHub(payload: {
    code: string;
    redirectUri: string;
    codeVerifier: string;
  }): Observable<AuthError | null> {
    return this.withCsrf((headers) =>
      this.http.post<ApiEnvelope<LoginResponse>>(
        `${environment.apiBaseUrl}/v1/auth/social/github/`,
        {
          code: payload.code,
          redirect_uri: payload.redirectUri,
          code_verifier: payload.codeVerifier,
        },
        { headers, withCredentials: true },
      ),
    ).pipe(
      tap((response) => this.saveTokens(response.data)),
      switchMap(() => this.fetchCurrentUser()),
      map(() => null),
      catchError((error: unknown) =>
        of({
          message: this.resolveErrorMessage(error, 'GitHub sign-in failed.'),
        }),
      ),
    );
  }

  register(request: RegisterRequest): Observable<AuthError | null> {
    return this.withCsrf((headers) =>
      this.http.post<ApiEnvelope<RegisterResponse>>(
        `${environment.apiBaseUrl}/v1/auth/register/`,
        request,
        { headers, withCredentials: true },
      ),
    ).pipe(
      tap((response) => this.saveTokens(response.data)),
      switchMap(() => this.fetchCurrentUser()),
      map(() => null),
      catchError((error: unknown) =>
        of({
          message: this.resolveErrorMessage(error, 'Registration failed.'),
        }),
      ),
    );
  }

  signOut(options?: SignOutOptions): void {
    this.withCsrf((headers) =>
      this.http.post(
        `${environment.apiBaseUrl}/v1/auth/logout/`,
        {},
        { headers, withCredentials: true },
      ),
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => undefined });
    this.clearSession();
    this.toast.dismissAll();
    if (options?.reason === 'idle') {
      void this.router.navigate(['/login'], {
        queryParams: { reason: 'idle' },
      });
      return;
    }
    const returnUrl = options?.returnUrl;
    if (returnUrl) {
      void this.router.navigate(['/login'], { queryParams: { returnUrl } });
      return;
    }
    void this.router.navigate(['/login']);
  }

  refreshAccessToken(): Observable<string | null> {
    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }

    this.refreshInFlight = this.withCsrf((headers) =>
      this.http.post<ApiEnvelope<RefreshResponse>>(
        `${environment.apiBaseUrl}/v1/auth/refresh/`,
        {},
        { headers, withCredentials: true },
      ),
    ).pipe(
      map((response) => {
        this.accessToken.set(response.data.access);
        this.sessionActive.set(true);
        return response.data.access;
      }),
      catchError(() => {
        this.clearSession();
        return of(null);
      }),
      tap(() => {
        this.refreshInFlight = null;
      }),
      shareReplay(1),
    );

    return this.refreshInFlight;
  }

  getAccessToken(): string | null {
    return this.accessToken();
  }

  loadCurrentUser(): Observable<UserProfile | null> {
    return this.fetchCurrentUser().pipe(
      tap(() => this.sessionActive.set(true)),
      catchError((error: unknown) => {
        if (!this.isAuthFailure(error)) {
          this.clearProfileCache();
          return of(null);
        }
        return this.refreshAccessToken().pipe(
          switchMap((token) => {
            if (!token) {
              return of(null);
            }
            return this.fetchCurrentUser().pipe(
              catchError(() => {
                this.clearSession();
                return of(null);
              }),
            );
          }),
        );
      }),
    );
  }

  updateProfile(
    update: Partial<Pick<UserProfile, 'name' | 'email'>>,
  ): Observable<AuthError | null> {
    return this.credentials.updateProfile(
      update,
      this.currentUser() !== null,
      (user) => this.saveUser(this.toUserProfile(user)),
    );
  }

  changePassword(
    currentPassword: string,
    newPassword: string,
  ): Observable<AuthError | null> {
    return this.credentials.changePassword(currentPassword, newPassword);
  }

  requestPasswordReset(email: string): Observable<AuthError | null> {
    return this.credentials.requestPasswordReset(email);
  }

  confirmPasswordReset(
    token: string,
    newPassword: string,
  ): Observable<AuthError | null> {
    return this.credentials.confirmPasswordReset(token, newPassword);
  }

  requestEmailVerification(): Observable<AuthError | null> {
    return this.credentials.requestEmailVerification();
  }

  confirmEmailVerification(token: string): Observable<AuthError | null> {
    return this.credentials.confirmEmailVerification(
      token,
      this.isAuthenticated(),
      (user) => this.saveUser(this.toUserProfile(user)),
    );
  }

  private fetchCurrentUser(): Observable<UserProfile> {
    return this.http
      .get<ApiEnvelope<CurrentUserResponse>>(
        `${environment.apiBaseUrl}/v1/auth/me/`,
        { withCredentials: true },
      )
      .pipe(
        map((response) => this.toUserProfile(response.data)),
        tap((user) => {
          this.saveUser(user);
          this.sessionActive.set(true);
        }),
      );
  }

  private isAuthFailure(error: unknown): boolean {
    return (
      error instanceof HttpErrorResponse &&
      (error.status === 401 || error.status === 403)
    );
  }

  private clearSession(): void {
    this.currentUser.set(null);
    this.accessToken.set(null);
    this.sessionActive.set(false);
    this.csrf.clearToken();
    localStorage.removeItem(LEGACY_ACCESS_TOKEN_KEY);
    localStorage.removeItem(LEGACY_REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  private buildInitials(name: string): string {
    const letters = name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');

    return letters || 'NU';
  }

  private saveTokens(tokens: LoginResponse): void {
    this.accessToken.set(tokens.access);
    this.sessionActive.set(true);
    localStorage.removeItem(LEGACY_ACCESS_TOKEN_KEY);
    localStorage.removeItem(LEGACY_REFRESH_TOKEN_KEY);
  }

  private withCsrf<T>(
    request: (headers: Record<string, string>) => Observable<T>,
  ): Observable<T> {
    return this.http
      .get<ApiEnvelope<CsrfResponse>>(
        `${environment.apiBaseUrl}/v1/auth/csrf/`,
        { withCredentials: true },
      )
      .pipe(
        switchMap((response) =>
          request({
            [response.data.header_name]: response.data.csrf_token,
          }),
        ),
      );
  }

  private saveUser(user: UserProfile): void {
    this.currentUser.set(user);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  private readUser(): UserProfile | null {
    const rawUser = localStorage.getItem(USER_KEY);
    if (!rawUser) {
      return null;
    }

    try {
      const parsed = JSON.parse(rawUser) as Partial<UserProfile>;
      return {
        id: parsed.id ?? '',
        name: parsed.name ?? '',
        email: parsed.email ?? '',
        role: parsed.role ?? 'member',
        initials: parsed.initials ?? 'NU',
        isVerified: parsed.isVerified ?? false,
      };
    } catch {
      localStorage.removeItem(USER_KEY);
      return null;
    }
  }

  private toUserProfile(user: CurrentUserResponse): UserProfile {
    const name = [user.first_name, user.last_name].filter(Boolean).join(' ');
    const resolvedName = name || user.email;

    return {
      id: user.id,
      name: resolvedName,
      email: user.email,
      role: roleFromApi(user),
      initials: this.buildInitials(resolvedName),
      isVerified: user.is_verified,
    };
  }

  private clearProfileCache(): void {
    this.currentUser.set(null);
    localStorage.removeItem(USER_KEY);
  }

  private resolveErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      const body = error.error;

      if (
        typeof body === 'object' &&
        body !== null &&
        'error' in body &&
        typeof body.error === 'object' &&
        body.error !== null &&
        'message' in body.error &&
        typeof body.error.message === 'string'
      ) {
        return body.error.message;
      }

      return error.message || fallback;
    }

    if (error instanceof Error) {
      return error.message;
    }

    return fallback;
  }
}
