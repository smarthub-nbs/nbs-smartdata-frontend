const AUTH_PATHS = [
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/auth/github/callback',
];

/** Allows same-site paths. Rejects missing, protocol-relative, and auth routes. */
export function safeReturnUrl(value: string | null | undefined): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) {
    return '/';
  }
  const path = value.split('?')[0];
  return AUTH_PATHS.includes(path) ? '/' : value;
}
