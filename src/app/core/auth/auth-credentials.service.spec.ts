import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AuthCredentialsService } from '@app/core/auth/auth-credentials.service';
import { ApiError } from '@app/core/models/api-error.model';
import { ApiService } from '@app/core/services/api.service';

describe('AuthCredentialsService', () => {
  let service: AuthCredentialsService;
  let api: jasmine.SpyObj<ApiService>;

  const user = {
    id: 'user-1',
    email: 'ada@example.com',
    first_name: 'Ada',
    last_name: 'Lovelace',
    is_verified: true,
    is_staff: false,
    is_superuser: false,
    roles: ['public'],
  };

  beforeEach(() => {
    api = jasmine.createSpyObj('ApiService', [
      'get',
      'post',
      'patch',
      'delete',
    ]);
    TestBed.configureTestingModule({
      providers: [
        AuthCredentialsService,
        { provide: ApiService, useValue: api },
      ],
    });
    service = TestBed.inject(AuthCredentialsService);
  });

  it('refuses a profile update when nobody is signed in', () => {
    let message = '';
    service
      .updateProfile({ name: 'Ada' }, false, () => undefined)
      .subscribe((error) => {
        message = error?.message ?? '';
      });
    expect(message).toBe('You are not signed in.');
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('splits a display name and reports the updated user', () => {
    api.patch.and.returnValue(of(user));
    const seen: unknown[] = [];
    let result: unknown = 'pending';
    service
      .updateProfile(
        { name: '  Ada Lovelace  ', email: ' ada@example.com ' },
        true,
        (next) => seen.push(next),
      )
      .subscribe((error) => {
        result = error;
      });

    expect(api.patch).toHaveBeenCalledWith('/v1/auth/me/', {
      first_name: 'Ada',
      last_name: 'Lovelace',
      email: 'ada@example.com',
    });
    expect(seen).toEqual([user]);
    expect(result).toBeNull();
  });

  it('maps profile field errors and falls back when the failure has no message', () => {
    api.patch.and.returnValue(
      throwError(
        () =>
          new ApiError('', 400, {
            error: {
              details: { fields: { first_name: ['Enter a name.'] } },
            },
          }),
      ),
    );
    let message = '';
    let fields: Record<string, string> = {};
    service
      .updateProfile({ name: 'Ada' }, true, () => undefined)
      .subscribe((error) => {
        message = error?.message ?? '';
        fields = error?.fieldErrors ?? {};
      });
    expect(message).toBe('Could not update profile.');
    expect(fields['name']).toBe('Enter a name.');

    api.patch.and.returnValue(throwError(() => new Error('offline')));
    service
      .updateProfile({ email: 'ada@example.com' }, true, () => undefined)
      .subscribe((error) => {
        message = error?.message ?? '';
      });
    expect(message).toBe('offline');
  });

  it('changes a password and maps the current-password field', () => {
    api.post.and.returnValue(of(null));
    let result: unknown = 'pending';
    service.changePassword('old-secret', 'new-secret').subscribe((error) => {
      result = error;
    });
    expect(api.post).toHaveBeenCalledWith('/v1/auth/password/change/', {
      current_password: 'old-secret',
      new_password: 'new-secret',
    });
    expect(result).toBeNull();

    api.post.and.returnValue(
      throwError(
        () =>
          new ApiError('Wrong password.', 400, {
            error: {
              details: { fields: { current_password: ['Incorrect.'] } },
            },
          }),
      ),
    );
    let fields: Record<string, string> = {};
    service.changePassword('old-secret', 'new-secret').subscribe((error) => {
      result = error?.message;
      fields = error?.fieldErrors ?? {};
    });
    expect(result).toBe('Wrong password.');
    expect(fields['currentPassword']).toBe('Incorrect.');
  });

  it('requests and confirms a password reset', () => {
    api.post.and.returnValue(of(null));
    service.requestPasswordReset(' ada@example.com ').subscribe();
    expect(api.post).toHaveBeenCalledWith('/v1/auth/password/reset/request/', {
      email: 'ada@example.com',
    });

    api.post.and.returnValue(throwError(() => 'nope'));
    let message = '';
    service.confirmPasswordReset('token', 'new-secret').subscribe((error) => {
      message = error?.message ?? '';
    });
    expect(api.post).toHaveBeenCalledWith('/v1/auth/password/reset/confirm/', {
      token: 'token',
      new_password: 'new-secret',
    });
    expect(message).toBe('Could not reset password.');
  });

  it('requests verification and applies the user only while signed in', () => {
    api.post.and.returnValue(of(null));
    service.requestEmailVerification().subscribe();
    expect(api.post).toHaveBeenCalledWith('/v1/auth/email/verify/request/', {});

    api.post.and.returnValue(of(user));
    const seen: unknown[] = [];
    service
      .confirmEmailVerification('token', true, (next) => seen.push(next))
      .subscribe();
    expect(seen).toEqual([user]);

    seen.length = 0;
    service
      .confirmEmailVerification('token', false, (next) => seen.push(next))
      .subscribe();
    expect(seen).toEqual([]);

    api.post.and.returnValue(throwError(() => new ApiError('Expired.', 400)));
    let message = '';
    service
      .confirmEmailVerification('token', true, () => undefined)
      .subscribe((error) => {
        message = error?.message ?? '';
      });
    expect(message).toBe('Expired.');
  });
});
