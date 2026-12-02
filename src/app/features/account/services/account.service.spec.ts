import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ApiError } from '@app/core/models/api-error.model';
import { AuthService } from '@app/core/auth/auth.service';
import { ApiService } from '@app/core/services/api.service';
import { ToastService } from '@app/core/services/toast.service';
import { Dataset, DatasetService } from '@app/features/datasets';
import { AccountService } from '@app/features/account/services/account.service';
import { UserProfile } from '@app/core/models/user.model';

const profile: UserProfile = {
  id: 'user-1',
  name: 'Asha Mushi',
  email: 'asha@nbs.go.tz',
  role: 'member',
  accountOrigin: 'staff',
  initials: 'AM',
  isVerified: true,
};

const dataset: Dataset = {
  id: 'ds-1',
  title: 'Population size',
  description: '',
  topicSlug: 'population',
  topicName: 'Population',
  format: 'CSV',
  frequency: 'Annual',
  region: 'National',
  keywords: [],
  publisher: 'NBS',
  updatedAt: '2026-01-01',
  recordCount: 1,
  license: 'Open',
};

describe('AccountService', () => {
  let account: AccountService;
  let api: jasmine.SpyObj<ApiService>;
  let toast: jasmine.SpyObj<ToastService>;
  const user = signal<UserProfile | null>(null);

  beforeEach(() => {
    user.set(null);
    api = jasmine.createSpyObj('ApiService', ['get', 'post', 'delete']);
    toast = jasmine.createSpyObj('ToastService', ['error']);
    api.get.and.returnValue(
      of({
        items: [
          {
            id: 'bookmark-1',
            created_at: '2026-03-01T10:00:00Z',
            dataset: {
              id: 'ds-1',
              slug: 'population-size',
              category: { id: 'cat-1', name: 'Census', slug: 'census' },
              metadata: [{ title: 'Population size (2022)' }],
            },
          },
        ],
        pagination: {
          page: 1,
          page_size: 100,
          total_pages: 1,
          total_items: 1,
        },
      }),
    );
    api.post.and.returnValue(of({ id: 'bookmark-2' }));
    api.delete.and.returnValue(of(null));

    TestBed.configureTestingModule({
      providers: [
        {
          provide: AuthService,
          useValue: { user, updateProfile: () => of(null) },
        },
        { provide: ApiService, useValue: api },
        { provide: DatasetService, useValue: { getById: () => undefined } },
        { provide: ToastService, useValue: toast },
      ],
    });
    account = TestBed.inject(AccountService);
  });

  it('stays empty until someone is signed in', () => {
    TestBed.flushEffects();

    expect(account.account()).toBeNull();
    expect(api.get).not.toHaveBeenCalled();
  });

  it('uses the bookmark title and rolls a failed save back', () => {
    user.set(profile);
    TestBed.flushEffects();

    expect(account.account()?.savedDatasets[0]?.title).toBe(
      'Population size (2022)',
    );
    expect(account.isDatasetSaved('ds-1')).toBeTrue();

    api.post.and.returnValue(
      throwError(() => new ApiError('Save failed', 500)),
    );
    account.addSavedDataset({ ...dataset, id: 'ds-2', title: 'Rainfall' });

    expect(account.isDatasetSaved('ds-2')).toBeFalse();
    expect(account.savedDatasetCount()).toBe(1);
    expect(toast.error).toHaveBeenCalledWith('Save failed');
  });

  it('keeps a preference change on this screen', () => {
    user.set(profile);
    TestBed.flushEffects();
    account.updatePreferences({ emailNotifications: false });

    expect(account.account()?.preferences.language).toBe('en');
    expect(account.account()?.preferences.emailNotifications).toBeFalse();
    expect(account.account()?.preferences.theme).toBe('system');
  });
});
