import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiError } from '@app/core/models/api-error.model';
import { ApiService } from '@app/core/services/api.service';
import { environment } from '@env/environment';

describe('ApiService', () => {
  let api: ApiService;
  let httpMock: HttpTestingController;
  const base = environment.apiBaseUrl;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), ApiService],
    });
    api = TestBed.inject(ApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('unwraps an envelope and sends query params', () => {
    let value = '';
    api
      .get<{ name: string }>('/v1/items/', { q: 'census' })
      .subscribe((data) => {
        value = data.name;
      });

    const request = httpMock.expectOne(
      (candidate) =>
        candidate.url === `${base}/v1/items/` &&
        candidate.params.get('q') === 'census',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ success: true, data: { name: 'Census' } });
    expect(value).toBe('Census');
  });

  it('returns a raw body when the response is not an envelope', () => {
    let value = '';
    api.post<string>('/v1/echo/', { ok: true }).subscribe((data) => {
      value = data;
    });

    const request = httpMock.expectOne(`${base}/v1/echo/`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ ok: true });
    request.flush('plain');
    expect(value).toBe('plain');
  });

  it('patches and deletes through the same client', () => {
    let patched = false;
    let deleted = false;
    api.patch('/v1/items/1/', { name: 'A' }).subscribe(() => {
      patched = true;
    });
    api.delete('/v1/items/1/').subscribe(() => {
      deleted = true;
    });

    const patch = httpMock.expectOne(
      (candidate) =>
        candidate.url === `${base}/v1/items/1/` && candidate.method === 'PATCH',
    );
    patch.flush({ success: true, data: null });

    const removed = httpMock.expectOne(
      (candidate) =>
        candidate.url === `${base}/v1/items/1/` &&
        candidate.method === 'DELETE',
    );
    removed.flush({ success: true, data: null });
    expect(patched).toBeTrue();
    expect(deleted).toBeTrue();
  });

  it('posts multipart form data and downloads a blob response', () => {
    const form = new FormData();
    let uploaded = false;
    api.postMultipart('/v1/upload/', form).subscribe(() => {
      uploaded = true;
    });
    const upload = httpMock.expectOne(`${base}/v1/upload/`);
    expect(upload.request.body).toBe(form);
    upload.flush({ success: true, data: { id: 'file' } });
    expect(uploaded).toBeTrue();

    let status = 0;
    api.downloadBlob('/v1/files/1/').subscribe((response) => {
      status = response.status;
    });
    const download = httpMock.expectOne(`${base}/v1/files/1/`);
    expect(download.request.responseType).toBe('blob');
    download.flush(new Blob(['a']), { status: 200, statusText: 'OK' });
    expect(status).toBe(200);
  });

  it('describes a failed file download without the request URL', () => {
    let message = '';
    api.downloadBlob('/v1/files/secret/').subscribe({
      error: (error: ApiError) => {
        message = error.message;
      },
    });
    const download = httpMock.expectOne(`${base}/v1/files/secret/`);
    download.flush(new Blob(['denied']), {
      status: 403,
      statusText: 'Forbidden',
    });
    expect(message).toBe('You do not have permission to download this file.');
    expect(message).not.toContain('http');
  });

  it('uses the envelope message, then status fallbacks', () => {
    const cases: { status: number; body: unknown; message: string }[] = [
      {
        status: 400,
        body: { error: { message: 'Name is required.' } },
        message: 'Name is required.',
      },
      {
        status: 400,
        body: { message: 'Already exists.' },
        message: 'Already exists.',
      },
      {
        status: 401,
        body: null,
        message: 'Your session has expired. Please sign in again.',
      },
      {
        status: 429,
        body: null,
        message: 'Too many requests. Please wait a moment and try again.',
      },
      {
        status: 503,
        body: null,
        message: 'Something went wrong on our side. Please try again later.',
      },
    ];

    for (const item of cases) {
      const caught = { error: new ApiError('', 0) };
      api.get('/v1/items/').subscribe({
        error: (error: ApiError) => {
          caught.error = error;
        },
      });
      httpMock
        .expectOne(`${base}/v1/items/`)
        .flush(item.body as object | null, {
          status: item.status,
          statusText: 'Error',
        });
      expect(caught.error.message).toBe(item.message);
      expect(caught.error.status).toBe(item.status);
    }
  });

  it('maps a network failure to a status of zero', () => {
    const caught = { error: new ApiError('', -1) };
    api.get('/v1/items/').subscribe({
      error: (error: ApiError) => {
        caught.error = error;
      },
    });
    httpMock
      .expectOne(`${base}/v1/items/`)
      .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown' });
    expect(caught.error.status).toBe(0);
    expect(caught.error.message.length).toBeGreaterThan(0);
  });
});
