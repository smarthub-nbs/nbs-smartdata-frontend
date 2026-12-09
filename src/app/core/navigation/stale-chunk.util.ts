const RELOAD_AT_KEY = 'nbs_chunk_reload_at';
const RELOAD_WINDOW_MS = 10_000;

export function isStaleChunkError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : '';
  return (
    message.includes('Failed to fetch dynamically imported module') ||
    message.includes('Importing a module script failed')
  );
}

/** Reloads once so a rebuilt or redeployed lazy chunk can be fetched again. */
export function reloadStaleLazyChunk(
  url: string,
  now = Date.now(),
  assign: (nextUrl: string) => void = (nextUrl) => {
    window.location.assign(nextUrl);
  },
): boolean {
  const stored = sessionStorage.getItem(RELOAD_AT_KEY);
  const last = stored === null ? null : Number(stored);
  if (last !== null && Number.isFinite(last) && now - last < RELOAD_WINDOW_MS) {
    return false;
  }
  sessionStorage.setItem(RELOAD_AT_KEY, String(now));
  assign(url);
  return true;
}
