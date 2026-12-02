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
import { authInterceptor } from '@app/core/interceptors/auth.interceptor';
import { AuthService } from '@app/core/auth/auth.service';
import { environment } from '@env/environment';

const api = environment.apiBaseUrl;

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let auth: jasmine.SpyObj<AuthService>;

  beforeEach(() => {
    auth = jasmine.createSpyObj('AuthService', ['getAccessToken']);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('passes requests through without Authorization when no token', () => {
    auth.getAccessToken.and.returnValue(null);

    http.get(`${api}/v1/dataset/`).subscribe();

    const request = httpMock.expectOne(`${api}/v1/dataset/`);
    expect(request.request.headers.has('Authorization')).toBeFalse();
    request.flush([]);
  });

  it('attaches Bearer token when present', () => {
    auth.getAccessToken.and.returnValue('access-token-123');

    http.get(`${api}/v1/dataset/`).subscribe();

    const request = httpMock.expectOne(`${api}/v1/dataset/`);
    expect(request.request.headers.get('Authorization')).toBe(
      'Bearer access-token-123',
    );
    request.flush([]);
  });

  it('omits Bearer on cookie-auth endpoints', () => {
    auth.getAccessToken.and.returnValue('expired-access-token');

    http.post(`${api}/v1/auth/refresh/`, {}).subscribe();

    const request = httpMock.expectOne(`${api}/v1/auth/refresh/`);
    expect(request.request.headers.has('Authorization')).toBeFalse();
    request.flush({ success: true, data: { access: 'new' } });
  });

  it('leaves the session token off API-key and third-party requests', () => {
    auth.getAccessToken.and.returnValue('access-token-123');

    http
      .get(`${api}/v1/gateway/datasets/`, {
        headers: { 'X-API-Key': 'sd_live_test' },
      })
      .subscribe();
    http.get('/tisp-api/datavalue').subscribe();

    const keyed = httpMock.expectOne(`${api}/v1/gateway/datasets/`);
    expect(keyed.request.headers.has('Authorization')).toBeFalse();
    expect(keyed.request.headers.get('X-API-Key')).toBe('sd_live_test');
    keyed.flush('[]');

    const external = httpMock.expectOne('/tisp-api/datavalue');
    expect(external.request.headers.has('Authorization')).toBeFalse();
    external.flush([]);
  });
});
