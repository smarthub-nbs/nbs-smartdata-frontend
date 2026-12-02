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
  if (!value) {
    return '/';
  }
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return '/';
  }
  if (
    !decoded.startsWith('/') ||
    decoded.startsWith('//') ||
    decoded.includes('\\')
  ) {
    return '/';
  }
  const path = decoded.split('?')[0];
  return AUTH_PATHS.includes(path) ? '/' : decoded;
}
