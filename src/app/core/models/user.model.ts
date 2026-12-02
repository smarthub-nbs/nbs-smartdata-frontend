export type UserRole =
  'public' | 'member' | 'developer' | 'publisher' | 'admin';

/** Who created the account. Public and social accounts cannot publish. */
export type AccountOrigin = 'staff' | 'public' | 'social';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  accountOrigin: AccountOrigin;
  initials: string;
  isVerified: boolean;
}
