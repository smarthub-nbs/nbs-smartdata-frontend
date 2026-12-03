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
  finalize,
  map,
  of,
  shareReplay,
  switchMap,
  tap,
} from 'rxjs';
import {
  AccountOrigin,
  UserProfile,
  UserRole,
} from '@app/core/models/user.model';
import { CsrfService } from '@app/core/auth/csrf.service';
import { ToastService } from '@app/core/services/toast.service';
import { roleFromApi } from '@app/core/auth/auth-role';
import { AuthCredentialsService } from '@app/core/auth/auth-credentials.service';
import { environment } from '@env/environment';

export interface AuthError {
  message: string;
  fieldErrors?: Record<string, string>;
}

export interface SignOutOptions {
  reason?: 'idle';
  returnUrl?: string;
}

/** Result of one refresh attempt. Credential failures are 400 and 401 only. */
export type AccessRefreshResult =
  | { status: 'success'; access: string }
  | { status: 'unauthorized' }
  | { status: 'unavailable' };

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

interface CurrentUserResponse {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  is_verified: boolean;
  is_staff: boolean;
  is_superuser: boolean;
  account_origin?: AccountOrigin;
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
  private refreshInFlight: Observable<AccessRefreshResult> | null = null;
  /** Bumped on sign-out and sign-in so an in-flight refresh cannot restore a stale session. */
  private sessionEpoch = 0;
  /** False while a sign-out revocation is in flight. */
  private restoreRefresh = true;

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
    return this.completeSignIn(
      this.withCsrf((headers) =>
        this.http.post<ApiEnvelope<LoginResponse>>(
          `${environment.apiBaseUrl}/v1/auth/login/`,
          {
            email: username.trim(),
            password,
          },
          { headers, withCredentials: true },
        ),
      ),
      'Sign in failed.',
    );
  }

  signInWithGoogle(accessToken: string): Observable<AuthError | null> {
    return this.completeSignIn(
      this.withCsrf((headers) =>
        this.http.post<ApiEnvelope<LoginResponse>>(
          `${environment.apiBaseUrl}/v1/auth/social/google/`,
          { access_token: accessToken },
          { headers, withCredentials: true },
        ),
      ),
      'Google sign-in failed.',
    );
  }

  signInWithGitHub(payload: {
    code: string;
    redirectUri: string;
    codeVerifier: string;
  }): Observable<AuthError | null> {
    return this.completeSignIn(
      this.withCsrf((headers) =>
        this.http.post<ApiEnvelope<LoginResponse>>(
          `${environment.apiBaseUrl}/v1/auth/social/github/`,
          {
            code: payload.code,
            redirect_uri: payload.redirectUri,
            code_verifier: payload.codeVerifier,
          },
          { headers, withCredentials: true },
        ),
      ),
      'GitHub sign-in failed.',
    );
  }

  register(request: RegisterRequest): Observable<AuthError | null> {
    return this.completeSignIn(
      this.withCsrf((headers) =>
        this.http.post<ApiEnvelope<RegisterResponse>>(
          `${environment.apiBaseUrl}/v1/auth/register/`,
          request,
          { headers, withCredentials: true },
        ),
      ),
      'Registration failed.',
    );
  }

  signOut(options?: SignOutOptions): void {
    const access = this.accessToken();
    this.sessionEpoch += 1;
    this.restoreRefresh = false;
    this.clearLocalSession();
    this.toast.dismissAll();
    this.navigateAfterSignOut(options);
    this.revokeServerSession(access);
  }

  refreshAccessToken(): Observable<AccessRefreshResult> {
    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }

    const epoch = this.sessionEpoch;
    this.refreshInFlight = this.executeRefresh(epoch).pipe(
      finalize(() => {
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
      catchError((error: unknown) => {
        if (!this.isAuthFailure(error)) {
          return of(this.currentUser());
        }
        return this.refreshAccessToken().pipe(
          switchMap((result) => {
            if (result.status === 'unavailable') {
              return of(this.currentUser());
            }
            if (result.status === 'unauthorized') {
              return of(null);
            }
            return this.fetchCurrentUser().pipe(
              catchError((retryError: unknown) => {
                if (this.isAuthFailure(retryError)) {
                  this.clearSession();
                  return of(null);
                }
                return of(this.currentUser());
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

  private navigateAfterSignOut(options?: SignOutOptions): void {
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

  /**
   * Clears the browser session immediately, then asks the API to drop cookies.
   * Logout requires a still-valid access token. A 401 retries once via refresh.
   * Network and 5xx responses retry the logout once. Neither path calls signOut.
   */
  private revokeServerSession(access: string | null): void {
    this.postLogout(access)
      .pipe(
        catchError((error: unknown) => this.recoverLogout(access, error)),
        finalize(() => {
          this.restoreRefresh = true;
          this.csrf.clearToken();
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({ error: () => undefined });
  }

  private recoverLogout(
    access: string | null,
    error: unknown,
  ): Observable<unknown> {
    if (this.isTransientFailure(error)) {
      return this.postLogout(access).pipe(catchError(() => of(null)));
    }
    if (error instanceof HttpErrorResponse && error.status === 403) {
      this.csrf.clearToken();
      return this.postLogout(access).pipe(catchError(() => of(null)));
    }
    if (!this.isCredentialFailure(error)) {
      return of(null);
    }
    return this.refreshAccessToken().pipe(
      switchMap((result) => {
        if (result.status !== 'success') {
          return of(null);
        }
        return this.postLogout(result.access).pipe(catchError(() => of(null)));
      }),
    );
  }

  private postLogout(access: string | null): Observable<unknown> {
    return this.withCsrf((headers) => {
      const requestHeaders = { ...headers };
      if (access) {
        requestHeaders['Authorization'] = `Bearer ${access}`;
      }
      return this.http.post(
        `${environment.apiBaseUrl}/v1/auth/logout/`,
        {},
        { headers: requestHeaders, withCredentials: true },
      );
    });
  }

  private executeRefresh(epoch: number): Observable<AccessRefreshResult> {
    return this.postRefresh().pipe(
      map((response) => this.rememberAccess(epoch, response.data.access)),
      catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 403) {
          this.csrf.clearToken();
          return this.postRefresh().pipe(
            map((response) => this.rememberAccess(epoch, response.data.access)),
            catchError((retryError: unknown) =>
              of(this.failRefresh(epoch, retryError)),
            ),
          );
        }
        return of(this.failRefresh(epoch, error));
      }),
    );
  }

  private postRefresh(): Observable<ApiEnvelope<RefreshResponse>> {
    return this.withCsrf((headers) =>
      this.http.post<ApiEnvelope<RefreshResponse>>(
        `${environment.apiBaseUrl}/v1/auth/refresh/`,
        {},
        { headers, withCredentials: true },
      ),
    );
  }

  private rememberAccess(epoch: number, access: string): AccessRefreshResult {
    if (this.restoreRefresh && epoch === this.sessionEpoch) {
      this.accessToken.set(access);
      this.sessionActive.set(true);
    }
    return { status: 'success', access };
  }

  /** 400/401 drop the local session. Other failures leave it in place. */
  private failRefresh(epoch: number, error: unknown): AccessRefreshResult {
    if (this.isCredentialFailure(error) && epoch === this.sessionEpoch) {
      this.clearSession();
      return { status: 'unauthorized' };
    }
    if (this.isCredentialFailure(error)) {
      return { status: 'unauthorized' };
    }
    return { status: 'unavailable' };
  }

  private completeSignIn<T extends { access: string }>(
    request$: Observable<ApiEnvelope<T>>,
    fallback: string,
  ): Observable<AuthError | null> {
    this.sessionEpoch += 1;
    return request$.pipe(
      tap((response) => this.saveTokens(response.data)),
      switchMap(() => this.fetchCurrentUser()),
      map(() => null),
      catchError((error: unknown) =>
        of({ message: this.resolveErrorMessage(error, fallback) }),
      ),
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

  /** Refresh cookie missing (400) or rejected (401). CSRF failure is 403. */
  private isCredentialFailure(error: unknown): boolean {
    return (
      error instanceof HttpErrorResponse &&
      (error.status === 400 || error.status === 401)
    );
  }

  private isTransientFailure(error: unknown): boolean {
    if (!(error instanceof HttpErrorResponse)) {
      return true;
    }
    return error.status === 0 || error.status >= 500;
  }

  private clearSession(): void {
    this.clearLocalSession();
    this.csrf.clearToken();
  }

  private clearLocalSession(): void {
    this.currentUser.set(null);
    this.accessToken.set(null);
    this.sessionActive.set(false);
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

  private saveTokens(tokens: { access: string }): void {
    this.accessToken.set(tokens.access);
    this.sessionActive.set(true);
    localStorage.removeItem(LEGACY_ACCESS_TOKEN_KEY);
    localStorage.removeItem(LEGACY_REFRESH_TOKEN_KEY);
  }

  private withCsrf<T>(
    request: (headers: Record<string, string>) => Observable<T>,
  ): Observable<T> {
    return this.csrf
      .ensureToken()
      .pipe(switchMap((header) => request({ [header.name]: header.value })));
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
        accountOrigin: parsed.accountOrigin ?? 'staff',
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
      accountOrigin:
        user.account_origin === 'public' || user.account_origin === 'social'
          ? user.account_origin
          : 'staff',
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
