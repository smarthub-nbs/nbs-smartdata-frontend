import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ApiService } from '@app/core/services/api.service';
import { AuthService } from '@app/core/auth/auth.service';
import { HttpClient } from '@angular/common/http';
import {
  BackendApiKey,
  BackendApiUsageLog,
  BackendIssuedApiKey,
  BackendPaginatedResponse,
} from '@app/features/developers/models/developer-api.model';
import { DeveloperApiService } from '@app/features/developers/services/developer-api.service';

const consumer = {
  id: 'consumer-1',
  name: 'NBS app',
  consumer_type: 'internal',
  organization_name: 'NBS',
  email: 'dev@nbs.go.tz',
  status: 'active',
};

function key(status: 'active' | 'revoked' = 'active'): BackendApiKey {
  return {
    id: 'key-1',
    consumer,
    name: 'Production',
    prefix: 'sd_live',
    status,
    expires_at: null,
    last_used_at: null,
    revoked_at: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    scopes: [],
  };
}

function page<T>(items: T[]): BackendPaginatedResponse<T> {
  return {
    items,
    pagination: {
      page: 1,
      page_size: 20,
      total_pages: 1,
      total_items: items.length,
      has_next: false,
      has_previous: false,
      next: null,
      previous: null,
    },
  };
}

describe('DeveloperApiService', () => {
  let service: DeveloperApiService;
  let api: jasmine.SpyObj<ApiService>;
  let signedIn: boolean;

  beforeEach(() => {
    signedIn = true;
    api = jasmine.createSpyObj('ApiService', ['get', 'post']);
    TestBed.configureTestingModule({
      providers: [
        { provide: ApiService, useValue: api },
        { provide: HttpClient, useValue: { get: () => of(null) } },
        {
          provide: AuthService,
          useValue: { isAuthenticated: () => signedIn },
        },
      ],
    });
    service = TestBed.inject(DeveloperApiService);
  });

  it('refuses to load keys before sign-in', (done) => {
    signedIn = false;

    service.loadKeys().subscribe({
      next: () => fail('expected an error'),
      error: (error: Error) => {
        expect(error.message).toBe('Sign in to load API keys.');
        expect(service.apiKeys()).toEqual([]);
        done();
      },
    });
  });

  it('keeps the prefix and drops a revoked key from the active list', () => {
    api.get.and.returnValue(of(page([key()])));
    service.loadKeys().subscribe();

    expect(service.apiKeys()[0]?.keyPrefix).toBe('sd_live••••');
    expect(service.activeKeys().length).toBe(1);

    api.post.and.returnValue(of({ status: 'revoked' }));
    service.revokeKey('key-1').subscribe();

    expect(service.apiKeys()[0]?.revoked).toBeTrue();
    expect(service.activeKeys()).toEqual([]);
  });

  it('groups usage for one dataset and counts a download', () => {
    const logs: BackendApiUsageLog[] = [
      {
        id: 'log-1',
        created_at: '2026-02-01T00:00:00Z',
        api_key_id: 'key-1',
        api_key_name: 'Production',
        api_key_prefix: 'sd_live',
        consumer_name: 'NBS app',
        endpoint: '/v1/gateway/datasets/pop-1/download/',
        method: 'GET',
        status_code: 200,
        ip_address: null,
        user_agent: null,
        dataset_id: null,
        response_time_ms: 12,
        error_code: null,
      },
      {
        id: 'log-2',
        created_at: '2026-02-02T00:00:00Z',
        api_key_id: 'key-1',
        api_key_name: 'Production',
        api_key_prefix: 'sd_live',
        consumer_name: 'NBS app',
        endpoint: '/v1/gateway/datasets/pop-1/',
        method: 'GET',
        status_code: 200,
        ip_address: null,
        user_agent: null,
        dataset_id: 'pop-1',
        response_time_ms: 8,
        error_code: null,
      },
    ];
    api.get.and.returnValue(of(page(logs)));

    let calls = 0;
    service.loadUsageLogs().subscribe((rows) => {
      calls = rows[0]?.apiCalls ?? 0;
      expect(rows).toEqual([
        jasmine.objectContaining({
          datasetId: 'pop-1',
          apiCalls: 2,
          downloads: 1,
          views: 2,
          lastAccessed: '2026-02-02T00:00:00Z',
        }),
      ]);
    });
    expect(calls).toBe(2);
  });

  it('stores a newly issued key at the front of the list', () => {
    const issued: BackendIssuedApiKey = { ...key(), api_key: 'sd_live_secret' };
    api.post.and.returnValue(of(issued));

    let plain = '';
    service.createKey('Production').subscribe((result) => {
      plain = result.plainKey;
    });

    expect(plain).toBe('sd_live_secret');
    expect(service.apiKeys()[0]?.label).toBe('Production');
  });
});
