import { roleFromApi } from '@app/core/auth/auth-role';

describe('roleFromApi', () => {
  const flags = { is_staff: false, is_superuser: false };

  it('grants admin only when the API roles include admin', () => {
    expect(roleFromApi({ ...flags, roles: ['admin'] })).toBe('admin');
    expect(roleFromApi({ ...flags, roles: ['super_admin'] })).toBe('admin');
  });

  it('does not promote Django staff or superuser flags', () => {
    expect(
      roleFromApi({ is_staff: true, is_superuser: false, roles: [] }),
    ).toBe('member');
    expect(
      roleFromApi({ is_staff: true, is_superuser: true, roles: ['publisher'] }),
    ).toBe('publisher');
  });

  it('maps publisher and developer from assigned roles', () => {
    expect(roleFromApi({ ...flags, roles: ['editor'] })).toBe('publisher');
    expect(roleFromApi({ ...flags, roles: ['developer'] })).toBe('developer');
  });

  it('keeps a public or social account as a member', () => {
    expect(
      roleFromApi({
        ...flags,
        roles: ['editor', 'admin'],
        account_origin: 'public',
      }),
    ).toBe('member');
    expect(
      roleFromApi({
        ...flags,
        roles: ['editor'],
        account_origin: 'social',
      }),
    ).toBe('member');
  });
});
