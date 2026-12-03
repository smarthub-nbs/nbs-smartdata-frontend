import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { errorInterceptor } from '@app/core/interceptors/error.interceptor';
import { AccessRefreshResult, AuthService } from '@app/core/auth/auth.service';
import { environment } from '@env/environment';
import { of, throwError } from 'rxjs';

const api = environment.apiBaseUrl;

describe('errorInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let auth: jasmine.SpyObj<AuthService>;
  let router: Router;

  beforeEach(() => {
    auth = jasmine.createSpyObj('AuthService', [
      'refreshAccessToken',
      'signOut',
      'getAccessToken',
      'isAuthenticated',
    ]);
    auth.getAccessToken.and.returnValue('access-token');
    auth.isAuthenticated.and.returnValue(true);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('passes through non-401 errors', () => {
    let status = 0;

    http.get(`${api}/v1/dataset/`).subscribe({
      error: (error) => {
        status = error.status;
      },
    });

    const request = httpMock.expectOne(`${api}/v1/dataset/`);
    request.flush('Server error', { status: 500, statusText: 'Server Error' });

    expect(status).toBe(500);
    expect(auth.refreshAccessToken).not.toHaveBeenCalled();
  });

  it('leaves anonymous visitors on the current page when refresh has no session', () => {
    auth.getAccessToken.and.returnValue(null);
    auth.isAuthenticated.and.returnValue(false);

    http.get(`${api}/v1/auth/refresh/`).subscribe({
      error: () => undefined,
    });

    const request = httpMock.expectOne(`${api}/v1/auth/refresh/`);
    request.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(auth.signOut).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('does not sign out or refresh again when refresh itself returns 401', () => {
    http.get(`${api}/v1/auth/refresh/`).subscribe({
      error: () => undefined,
    });

    const request = httpMock.expectOne(`${api}/v1/auth/refresh/`);
    request.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(auth.signOut).not.toHaveBeenCalled();
    expect(auth.refreshAccessToken).not.toHaveBeenCalled();
    httpMock.expectNone(`${api}/v1/auth/refresh/`);
  });

  it('does not sign out when logout returns 401', () => {
    http.post(`${api}/v1/auth/logout/`, {}).subscribe({
      error: () => undefined,
    });

    httpMock
      .expectOne(`${api}/v1/auth/logout/`)
      .flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(auth.signOut).not.toHaveBeenCalled();
    expect(auth.refreshAccessToken).not.toHaveBeenCalled();
  });

  it('stays on the page when an anonymous request is unauthorized', () => {
    auth.getAccessToken.and.returnValue(null);
    auth.isAuthenticated.and.returnValue(false);
    auth.refreshAccessToken.and.returnValue(
      of<AccessRefreshResult>({ status: 'unauthorized' }),
    );

    http.get(`${api}/v1/dataset/`).subscribe({
      error: () => undefined,
    });

    const first = httpMock.expectOne(`${api}/v1/dataset/`);
    first.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(auth.signOut).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('retries the request after a successful token refresh', () => {
    auth.refreshAccessToken.and.returnValue(
      of<AccessRefreshResult>({ status: 'success', access: 'fresh-token' }),
    );

    let body: unknown;

    http.get(`${api}/v1/dataset/`).subscribe((response) => {
      body = response;
    });

    const first = httpMock.expectOne(`${api}/v1/dataset/`);
    first.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    const retry = httpMock.expectOne(`${api}/v1/dataset/`);
    expect(retry.request.headers.get('Authorization')).toBe(
      'Bearer fresh-token',
    );
    retry.flush({ success: true, data: [] });

    expect(body).toEqual({ success: true, data: [] });
    expect(auth.refreshAccessToken).toHaveBeenCalled();
  });

  it('signs out when token refresh is unauthorized', () => {
    auth.refreshAccessToken.and.returnValue(
      of<AccessRefreshResult>({ status: 'unauthorized' }),
    );

    http.get(`${api}/v1/dataset/`).subscribe({
      error: () => undefined,
    });

    const first = httpMock.expectOne(`${api}/v1/dataset/`);
    first.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(auth.signOut).toHaveBeenCalledOnceWith({ returnUrl: router.url });
    expect(router.navigate).not.toHaveBeenCalled();
    httpMock.expectNone(`${api}/v1/dataset/`);
    expect(auth.refreshAccessToken).toHaveBeenCalledTimes(1);
  });

  it('keeps the session when refresh is unavailable', () => {
    auth.refreshAccessToken.and.returnValue(
      of<AccessRefreshResult>({ status: 'unavailable' }),
    );
    let status = 0;

    http.get(`${api}/v1/dataset/`).subscribe({
      error: (error) => {
        status = error.status;
      },
    });

    httpMock
      .expectOne(`${api}/v1/dataset/`)
      .flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(status).toBe(401);
    expect(auth.signOut).not.toHaveBeenCalled();
    expect(auth.refreshAccessToken).toHaveBeenCalledTimes(1);
    httpMock.expectNone(`${api}/v1/dataset/`);
  });

  it('does not refresh again when the retried request is unauthorized', () => {
    auth.refreshAccessToken.and.returnValue(
      of<AccessRefreshResult>({ status: 'success', access: 'fresh-token' }),
    );

    http.get(`${api}/v1/dataset/`).subscribe({
      error: () => undefined,
    });

    httpMock
      .expectOne(`${api}/v1/dataset/`)
      .flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    httpMock
      .expectOne(`${api}/v1/dataset/`)
      .flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(auth.refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it('retries every simultaneous 401 after refresh', () => {
    let refreshCalls = 0;
    auth.refreshAccessToken.and.callFake(() => {
      refreshCalls += 1;
      return of<AccessRefreshResult>({
        status: 'success',
        access: 'shared-token',
      });
    });

    http.get(`${api}/v1/dataset/`).subscribe();
    http.get(`${api}/v1/dataset/categories/`).subscribe();

    httpMock
      .expectOne(`${api}/v1/dataset/`)
      .flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    httpMock
      .expectOne(`${api}/v1/dataset/categories/`)
      .flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    const retries = httpMock.match((request) => request.url.startsWith(api));
    expect(retries.length).toBe(2);
    expect(
      retries.every(
        (request) =>
          request.request.headers.get('Authorization') ===
          'Bearer shared-token',
      ),
    ).toBeTrue();
    retries.forEach((request) => request.flush({ ok: true }));

    expect(refreshCalls).toBe(2);
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it('lets session restore handle an unauthorized profile read', () => {
    auth.refreshAccessToken.and.returnValue(
      throwError(() => new Error('should not refresh')),
    );

    http.get(`${api}/v1/auth/me/`).subscribe({
      error: () => undefined,
    });

    const request = httpMock.expectOne(`${api}/v1/auth/me/`);
    request.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(auth.refreshAccessToken).not.toHaveBeenCalled();
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it('does not retry auth login failures through refresh', () => {
    auth.refreshAccessToken.and.returnValue(
      throwError(() => new Error('should not refresh')),
    );

    http.post(`${api}/v1/auth/login/`, {}).subscribe({
      error: () => undefined,
    });

    const request = httpMock.expectOne(`${api}/v1/auth/login/`);
    request.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(auth.signOut).not.toHaveBeenCalled();
    expect(auth.refreshAccessToken).not.toHaveBeenCalled();
  });

  it('does not refresh the session when an API key is rejected', () => {
    auth.refreshAccessToken.and.returnValue(
      throwError(() => new Error('should not refresh')),
    );
    let status = 0;

    http
      .get(`${api}/v1/gateway/datasets/`, {
        headers: { 'X-API-Key': 'sd_live_bad' },
      })
      .subscribe({
        error: (error) => {
          status = error.status;
        },
      });

    httpMock
      .expectOne(`${api}/v1/gateway/datasets/`)
      .flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(status).toBe(401);
    expect(auth.refreshAccessToken).not.toHaveBeenCalled();
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it('does not refresh the session for a third-party 401', () => {
    auth.refreshAccessToken.and.returnValue(
      throwError(() => new Error('should not refresh')),
    );

    http.get('/tisp-api/datavalue').subscribe({
      error: () => undefined,
    });

    httpMock
      .expectOne('/tisp-api/datavalue')
      .flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(auth.refreshAccessToken).not.toHaveBeenCalled();
    expect(auth.signOut).not.toHaveBeenCalled();
  });
});

describe('errorInterceptor session refresh', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        AuthService,
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('uses one refresh request for simultaneous 401 responses', () => {
    http.get(`${api}/v1/dataset/`).subscribe();
    http.get(`${api}/v1/dataset/categories/`).subscribe();

    httpMock
      .expectOne(`${api}/v1/dataset/`)
      .flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    httpMock
      .expectOne(`${api}/v1/dataset/categories/`)
      .flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    httpMock.expectOne(`${api}/v1/auth/csrf/`).flush({
      success: true,
      message: 'ok',
      data: { csrf_token: 'csrf-token', header_name: 'X-CSRFToken' },
    });
    const refresh = httpMock.match(`${api}/v1/auth/refresh/`);
    expect(refresh.length).toBe(1);
    refresh[0]?.flush({
      success: true,
      message: 'ok',
      data: { access: 'shared-access' },
    });

    const retries = httpMock.match((request) =>
      request.url.startsWith(`${api}/v1/dataset`),
    );
    expect(retries.length).toBe(2);
    for (const retry of retries) {
      expect(retry.request.headers.get('Authorization')).toBe(
        'Bearer shared-access',
      );
      retry.flush({ ok: true });
    }
  });

  it('does not refresh again after a failed refresh', () => {
    http.get(`${api}/v1/dataset/`).subscribe({ error: () => undefined });

    httpMock
      .expectOne(`${api}/v1/dataset/`)
      .flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    httpMock.expectOne(`${api}/v1/auth/csrf/`).flush({
      success: true,
      message: 'ok',
      data: { csrf_token: 'csrf-token', header_name: 'X-CSRFToken' },
    });
    httpMock
      .expectOne(`${api}/v1/auth/refresh/`)
      .flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(httpMock.match(`${api}/v1/auth/refresh/`).length).toBe(0);
    expect(httpMock.match(`${api}/v1/dataset/`).length).toBe(0);
    expect(TestBed.inject(AuthService).isAuthenticated()).toBeFalse();
  });
});
