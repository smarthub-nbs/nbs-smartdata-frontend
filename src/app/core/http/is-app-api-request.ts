import { environment } from '@env/environment';

/** True when the URL is this app's API, not TISP or another host. */
export function isAppApiRequest(url: string): boolean {
  const base = environment.apiBaseUrl.replace(/\/$/, '');
  return url === base || url.startsWith(`${base}/`);
}
