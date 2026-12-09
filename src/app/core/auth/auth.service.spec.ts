import {
  provideHttpClient,
  withInterceptorsFromDi,
} from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ApiService } from '@app/core/services/api.service';
import {
  AccessRefreshResult,
  AuthError,
  AuthService,
} from '@app/core/auth/auth.service';
import { environment } from '@env/environment';

const apiBase = environment.apiBaseUrl;

function flushCsrf(httpMock: HttpTestingController): TestRequest {
  const csrf = httpMock.expectOne(`${apiBase}/v1/auth/csrf/`);
  expect(csrf.request.method).toBe('GET');
  csrf.flush({
    success: true,
    message: 'ok',
    data: { csrf_token: 'csrf-token', header_name: 'X-CSRFToken' },
  });
  return csrf;
}

const currentUserResponse = {
  id: 'user-1',
  email: 'admin@example.com',
  first_name: 'Admin',
  last_name: 'User',
  is_verified: true,
  is_staff: true,
  is_superuser: false,
  roles: ['admin'],
};

const developerUserResponse = {
  ...currentUserResponse,
  email: 'dev@example.com',
  first_name: 'Dev',
  last_name: 'User',
  is_staff: false,
  roles: ['developer'],
};

function signIn(service: AuthService, httpMock: HttpTestingController): void {
  service.signInWithPassword('admin@example.com', 'secret').subscribe();
  flushCsrf(httpMock);
  httpMock.expectOne(`${apiBase}/v1/auth/login/`).flush({
    success: true,
    message: 'ok',
    data: { access: 'access-token' },
  });
  httpMock.expectOne(`${apiBase}/v1/auth/me/`).flush({
    success: true,
    message: 'ok',
    data: currentUserResponse,
  });
}

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let router: jasmine.SpyObj<Router>;

  beforeEach(() => {
    localStorage.clear();
    router = jasmine.createSpyObj('Router', ['navigate']);

    TestBed.configureTestingModule({
      providers: [
        AuthService,
        ApiService,
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
        { provide: Router, useValue: router },
      ],
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('signs in, stores tokens, and loads the current user', () => {
    let result: unknown;

    service
      .signInWithPassword('admin@example.com', 'secret')
      .subscribe((value) => {
        result = value;
      });

    flushCsrf(httpMock);

    const login = httpMock.expectOne(`${apiBase}/v1/auth/login/`);
    expect(login.request.body).toEqual({
      email: 'admin@example.com',
      password: 'secret',
    });
    expect(login.request.headers.get('X-CSRFToken')).toBe('csrf-token');
    login.flush({
      success: true,
      message: 'ok',
      data: { access: 'access-token' },
    });

    const me = httpMock.expectOne(`${apiBase}/v1/auth/me/`);
    me.flush({
      success: true,
      message: 'ok',
      data: currentUserResponse,
    });

    expect(result).toBeNull();
    expect(service.isAuthenticated()).toBeTrue();
    expect(service.user()?.role).toBe('admin');
    expect(service.getAccessToken()).toBe('access-token');
    expect(localStorage.getItem('nbs_access_token')).toBeNull();
    expect(localStorage.getItem('nbs_refresh_token')).toBeNull();
  });

  it('keeps the access token in memory when login uses cookies', () => {
    let result: unknown;

    service
      .signInWithPassword('admin@example.com', 'secret')
      .subscribe((value) => {
        result = value;
      });

    flushCsrf(httpMock);

    httpMock.expectOne(`${apiBase}/v1/auth/login/`).flush({
      success: true,
      message: 'ok',
      data: { access: 'access-token' },
    });

    httpMock.expectOne(`${apiBase}/v1/auth/me/`).flush({
      success: true,
      message: 'ok',
      data: currentUserResponse,
    });

    expect(result).toBeNull();
    expect(service.getAccessToken()).toBe('access-token');
    expect(localStorage.getItem('nbs_access_token')).toBeNull();
    expect(localStorage.getItem('nbs_refresh_token')).toBeNull();
  });

  it('returns an auth error when sign in fails', () => {
    let error!: AuthError | null;

    service
      .signInWithPassword('bad@example.com', 'wrong')
      .subscribe((value) => {
        error = value;
      });

    flushCsrf(httpMock);

    const login = httpMock.expectOne(`${apiBase}/v1/auth/login/`);
    login.flush(
      {
        success: false,
        error: { code: 'invalid_credentials', message: 'Invalid credentials.' },
      },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(error?.message).toContain('Invalid credentials');
    expect(service.isAuthenticated()).toBeFalse();
  });

  it('registers, stores tokens, and loads the current user', () => {
    let result: unknown;

    service
      .register({
        email: 'new@example.com',
        password: 'secret123',
        first_name: 'New',
        last_name: 'User',
      })
      .subscribe((value) => {
        result = value;
      });

    flushCsrf(httpMock);

    const register = httpMock.expectOne(`${apiBase}/v1/auth/register/`);
    expect(register.request.headers.get('X-CSRFToken')).toBe('csrf-token');
    register.flush({
      success: true,
      message: 'ok',
      data: { access: 'access-token' },
    });

    const me = httpMock.expectOne(`${apiBase}/v1/auth/me/`);
    me.flush({
      success: true,
      message: 'ok',
      data: developerUserResponse,
    });

    expect(result).toBeNull();
    expect(service.user()?.role).toBe('developer');
    expect(service.canManageApiKeys()).toBeTrue();
    expect(service.canReviewDatasets()).toBeFalse();
  });

  it('returns an auth error when registration fails', () => {
    let error!: AuthError | null;

    service
      .register({
        email: 'taken@example.com',
        password: 'secret123',
        first_name: 'Taken',
        last_name: 'User',
      })
      .subscribe((value) => {
        error = value;
      });

    flushCsrf(httpMock);

    const register = httpMock.expectOne(`${apiBase}/v1/auth/register/`);
    register.flush(
      {
        success: false,
        error: { code: 'validation_error', message: 'Email already exists.' },
      },
      { status: 400, statusText: 'Bad Request' },
    );

    expect(error?.message).toContain('Email already exists');
    expect(service.isAuthenticated()).toBeFalse();
  });

  it('refreshes the access token via HttpOnly cookie', () => {
    let result!: AccessRefreshResult;

    service.refreshAccessToken().subscribe((value) => {
      result = value;
    });

    flushCsrf(httpMock);

    const refresh = httpMock.expectOne(`${apiBase}/v1/auth/refresh/`);
    expect(refresh.request.body).toEqual({});
    expect(refresh.request.withCredentials).toBeTrue();
    expect(refresh.request.headers.get('X-CSRFToken')).toBe('csrf-token');
    refresh.flush({
      success: true,
      message: 'ok',
      data: { access: 'new-access-token' },
    });

    expect(result).toEqual({ status: 'success', access: 'new-access-token' });
    expect(service.getAccessToken()).toBe('new-access-token');
    expect(localStorage.getItem('nbs_access_token')).toBeNull();
    expect(localStorage.getItem('nbs_refresh_token')).toBeNull();
  });

  it('clears the session when the refresh credential is rejected', () => {
    localStorage.setItem('nbs_access_token', 'old-access');
    localStorage.setItem(
      'nbs_user',
      JSON.stringify({
        id: 'user-1',
        name: 'Admin User',
        email: 'admin@example.com',
        role: 'admin',
        initials: 'AU',
        isVerified: true,
      }),
    );

    let result!: AccessRefreshResult;

    service.refreshAccessToken().subscribe((value) => {
      result = value;
    });

    flushCsrf(httpMock);

    const refresh = httpMock.expectOne(`${apiBase}/v1/auth/refresh/`);
    expect(refresh.request.body).toEqual({});
    refresh.flush(
      { success: false, error: { code: 'token_invalid', message: 'Expired.' } },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(result).toEqual({ status: 'unauthorized' });
    expect(service.isAuthenticated()).toBeFalse();
    expect(service.getAccessToken()).toBeNull();
    expect(localStorage.getItem('nbs_access_token')).toBeNull();
    expect(localStorage.getItem('nbs_user')).toBeNull();
    httpMock.expectNone(`${apiBase}/v1/auth/refresh/`);
  });

  it('signs out, clears storage, and navigates to login', () => {
    localStorage.setItem('nbs_access_token', 'access-token');
    localStorage.setItem(
      'nbs_user',
      JSON.stringify({
        id: 'user-1',
        name: 'Admin User',
        email: 'admin@example.com',
        role: 'admin',
        initials: 'AU',
        isVerified: true,
      }),
    );

    service.signOut();

    flushCsrf(httpMock);

    const logout = httpMock.expectOne(`${apiBase}/v1/auth/logout/`);
    expect(logout.request.body).toEqual({});
    expect(logout.request.headers.get('X-CSRFToken')).toBe('csrf-token');
    logout.flush({ success: true, message: 'ok' });

    expect(localStorage.getItem('nbs_access_token')).toBeNull();
    expect(localStorage.getItem('nbs_refresh_token')).toBeNull();
    expect(localStorage.getItem('nbs_user')).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('navigates to login with idle reason when signed out due to inactivity', () => {
    localStorage.setItem('nbs_access_token', 'access-token');

    service.signOut({ reason: 'idle' });

    flushCsrf(httpMock);

    const logout = httpMock.expectOne(`${apiBase}/v1/auth/logout/`);
    expect(logout.request.body).toEqual({});
    logout.flush({ success: true, message: 'ok' });

    expect(router.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { reason: 'idle' },
    });
  });

  it('exposes role-based permission signals', () => {
    let result: unknown;

    service
      .signInWithPassword('admin@example.com', 'secret')
      .subscribe((value) => {
        result = value;
      });

    flushCsrf(httpMock);

    httpMock.expectOne(`${apiBase}/v1/auth/login/`).flush({
      success: true,
      message: 'ok',
      data: { access: 'access-token' },
    });

    httpMock.expectOne(`${apiBase}/v1/auth/me/`).flush({
      success: true,
      message: 'ok',
      data: currentUserResponse,
    });

    expect(result).toBeNull();
    expect(service.hasRole('admin')).toBeTrue();
    expect(service.canReviewDatasets()).toBeTrue();
    expect(service.canManageOwnDatasets()).toBeTrue();
    expect(service.canManageApiKeys()).toBeTrue();
    expect(service.isAdmin()).toBeTrue();
  });

  it('does not treat Django staff as a SmartData admin', () => {
    let result: unknown;

    service
      .signInWithPassword('staff@example.com', 'secret')
      .subscribe((value) => {
        result = value;
      });

    flushCsrf(httpMock);

    httpMock.expectOne(`${apiBase}/v1/auth/login/`).flush({
      success: true,
      message: 'ok',
      data: { access: 'access-token' },
    });

    httpMock.expectOne(`${apiBase}/v1/auth/me/`).flush({
      success: true,
      message: 'ok',
      data: {
        ...currentUserResponse,
        email: 'staff@example.com',
        is_staff: true,
        is_superuser: true,
        roles: ['publisher'],
      },
    });

    expect(result).toBeNull();
    expect(service.isAdmin()).toBeFalse();
    expect(service.hasRole('publisher')).toBeTrue();
    expect(service.canManageOwnDatasets()).toBeTrue();
    expect(service.canReviewDatasets()).toBeFalse();
  });

  it('shares one refresh request across simultaneous callers', () => {
    service.refreshAccessToken().subscribe();
    service.refreshAccessToken().subscribe();

    flushCsrf(httpMock);
    const refresh = httpMock.expectOne(`${apiBase}/v1/auth/refresh/`);
    refresh.flush({
      success: true,
      message: 'ok',
      data: { access: 'shared-access-token' },
    });

    expect(service.getAccessToken()).toBe('shared-access-token');
  });

  it('restores a session from the refresh cookie when no access token is stored', () => {
    let profile: unknown;

    service.loadCurrentUser().subscribe((value) => {
      profile = value;
    });

    httpMock
      .expectOne(`${apiBase}/v1/auth/me/`)
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    flushCsrf(httpMock);
    const refresh = httpMock.expectOne(`${apiBase}/v1/auth/refresh/`);
    expect(refresh.request.withCredentials).toBeTrue();
    refresh.flush({
      success: true,
      message: 'ok',
      data: { access: 'restored-access' },
    });
    httpMock.expectOne(`${apiBase}/v1/auth/me/`).flush({
      success: true,
      message: 'ok',
      data: currentUserResponse,
    });

    expect(profile).toEqual(
      jasmine.objectContaining({ email: 'admin@example.com', role: 'admin' }),
    );
    expect(service.getAccessToken()).toBe('restored-access');
    expect(service.isAuthenticated()).toBeTrue();
    expect(localStorage.getItem('nbs_access_token')).toBeNull();
    expect(localStorage.getItem('nbs_refresh_token')).toBeNull();
  });

  it('clears a missing refresh cookie without refreshing again', () => {
    let profile: unknown = 'pending';

    service.loadCurrentUser().subscribe((value) => {
      profile = value;
    });

    httpMock
      .expectOne(`${apiBase}/v1/auth/me/`)
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    flushCsrf(httpMock);
    httpMock.expectOne(`${apiBase}/v1/auth/refresh/`).flush(
      {
        success: false,
        error: {
          code: 'validation_error',
          message: 'Refresh token cookie is missing.',
        },
      },
      { status: 400, statusText: 'Bad Request' },
    );

    expect(profile).toBeNull();
    expect(service.isAuthenticated()).toBeFalse();
    httpMock.expectNone(`${apiBase}/v1/auth/me/`);
    httpMock.expectNone(`${apiBase}/v1/auth/refresh/`);
  });

  it('keeps the session when refresh returns 500', () => {
    signIn(service, httpMock);

    let result!: AccessRefreshResult;
    service.refreshAccessToken().subscribe((value) => {
      result = value;
    });

    httpMock
      .expectOne(`${apiBase}/v1/auth/refresh/`)
      .flush(
        { success: false, error: { message: 'unavailable' } },
        { status: 500, statusText: 'Server Error' },
      );

    expect(result).toEqual({ status: 'unavailable' });
    expect(service.isAuthenticated()).toBeTrue();
    expect(service.getAccessToken()).toBe('access-token');
    expect(localStorage.getItem('nbs_user')).not.toBeNull();
    httpMock.expectNone(`${apiBase}/v1/auth/refresh/`);
  });

  it('keeps the session when refresh fails because the network dropped', () => {
    signIn(service, httpMock);

    let result!: AccessRefreshResult;
    service.refreshAccessToken().subscribe((value) => {
      result = value;
    });

    httpMock
      .expectOne(`${apiBase}/v1/auth/refresh/`)
      .error(new ProgressEvent('error'));

    expect(result).toEqual({ status: 'unavailable' });
    expect(service.isAuthenticated()).toBeTrue();
    expect(service.getAccessToken()).toBe('access-token');
    httpMock.expectNone(`${apiBase}/v1/auth/refresh/`);
  });

  it('retries server logout once when it fails and then stops', () => {
    signIn(service, httpMock);

    service.signOut();

    expect(service.isAuthenticated()).toBeFalse();
    expect(service.getAccessToken()).toBeNull();
    expect(localStorage.getItem('nbs_user')).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);

    const first = httpMock.expectOne(`${apiBase}/v1/auth/logout/`);
    expect(first.request.headers.get('Authorization')).toBe(
      'Bearer access-token',
    );
    first.flush({}, { status: 500, statusText: 'Server Error' });

    const second = httpMock.expectOne(`${apiBase}/v1/auth/logout/`);
    second.flush({}, { status: 500, statusText: 'Server Error' });
    httpMock.expectNone(`${apiBase}/v1/auth/logout/`);
    httpMock.expectNone(`${apiBase}/v1/auth/refresh/`);
  });

  it('does not loop logout when the access token and refresh cookie are both rejected', () => {
    signIn(service, httpMock);

    service.signOut();

    httpMock
      .expectOne(`${apiBase}/v1/auth/logout/`)
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    httpMock
      .expectOne(`${apiBase}/v1/auth/refresh/`)
      .flush({}, { status: 401, statusText: 'Unauthorized' });

    httpMock.expectNone(`${apiBase}/v1/auth/logout/`);
    httpMock.expectNone(`${apiBase}/v1/auth/refresh/`);
    expect(service.isAuthenticated()).toBeFalse();
    expect(localStorage.getItem('nbs_access_token')).toBeNull();
  });

  it('clears a cached role when profile reload fails after refresh', () => {
    localStorage.setItem(
      'nbs_user',
      JSON.stringify({
        id: 'user-1',
        name: 'Admin User',
        email: 'admin@example.com',
        role: 'admin',
        initials: 'AU',
        isVerified: true,
      }),
    );
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        ApiService,
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
        { provide: Router, useValue: router },
      ],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    expect(service.user()?.role).toBe('admin');

    let profile: unknown;
    service.loadCurrentUser().subscribe((value) => {
      profile = value;
    });

    httpMock
      .expectOne(`${apiBase}/v1/auth/me/`)
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    flushCsrf(httpMock);
    httpMock.expectOne(`${apiBase}/v1/auth/refresh/`).flush({
      success: true,
      message: 'ok',
      data: { access: 'refreshed-access-token' },
    });
    httpMock
      .expectOne(`${apiBase}/v1/auth/me/`)
      .flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(profile).toBeNull();
    expect(service.user()).toBeNull();
    expect(service.isAuthenticated()).toBeFalse();
    expect(localStorage.getItem('nbs_user')).toBeNull();
  });

  it('fetches the csrf token once and again only after sign-out', () => {
    const signedIn = {
      success: true,
      message: 'ok',
      data: { access: 'access-token' },
    };
    const profile = {
      success: true,
      message: 'ok',
      data: currentUserResponse,
    };

    service.signInWithPassword('admin@example.com', 'secret').subscribe();
    flushCsrf(httpMock);
    httpMock.expectOne(`${apiBase}/v1/auth/login/`).flush(signedIn);
    httpMock.expectOne(`${apiBase}/v1/auth/me/`).flush(profile);

    service.signInWithPassword('admin@example.com', 'secret').subscribe();
    httpMock.expectNone(`${apiBase}/v1/auth/csrf/`);
    httpMock.expectOne(`${apiBase}/v1/auth/login/`).flush(signedIn);
    httpMock.expectOne(`${apiBase}/v1/auth/me/`).flush(profile);

    service.signOut();
    const logout = httpMock.expectOne(`${apiBase}/v1/auth/logout/`);
    expect(logout.request.headers.get('X-CSRFToken')).toBe('csrf-token');
    logout.flush({ success: true, message: 'ok' });

    service.refreshAccessToken().subscribe();
    flushCsrf(httpMock);
    httpMock.expectOne(`${apiBase}/v1/auth/refresh/`).flush({
      success: true,
      message: 'ok',
      data: { access: 'after-logout' },
    });
    expect(service.getAccessToken()).toBe('after-logout');
  });
});
