import { UserRole } from '@app/core/models/user.model';

export interface ApiRoleSource {
  is_staff: boolean;
  is_superuser: boolean;
  roles: string[];
}

/** Product role comes from `roles`. Django staff flags are not SmartData roles. */
export function roleFromApi(user: ApiRoleSource): UserRole {
  if (user.roles.includes('admin') || user.roles.includes('super_admin')) {
    return 'admin';
  }
  if (user.roles.includes('publisher') || user.roles.includes('editor')) {
    return 'publisher';
  }
  if (user.roles.includes('developer')) {
    return 'developer';
  }
  return 'member';
}
