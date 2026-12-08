import { assertPublicEndpoint } from './publicEndpoint';

/** Operator-reviewed exact HTTPS origins; discovery cannot grant network access. */
export function trustedRadioOrigins(raw: string): Set<string> {
  return new Set(raw.split(',').map(value => value.trim()).filter(Boolean).map(value => {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
      throw new Error('Radio allowlist entries must be exact HTTPS origins');
    }
    return url.origin;
  }));
}
export function isTrustedRadioUrl(value: string | null, allowed: Set<string>): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && allowed.has(url.origin);
  } catch { return false; }
}
export function createTrustedRadioFetch(allowed: Set<string>, fetchImpl: typeof fetch = fetch,
  validate: (url: string) => Promise<void> = assertPublicEndpoint): typeof fetch {
  return async (input, init) => {
    const value = input instanceof Request ? input.url : String(input);
    if (!isTrustedRadioUrl(value, allowed)) throw new Error('Radio origin not approved');
    await validate(value);
    const response = await fetchImpl(input, { ...init, redirect: 'manual', cache: 'no-store' });
    if (response.status >= 300 && response.status < 400) {
      void response.body?.cancel().catch(() => undefined);
      throw new Error('Radio redirects are not allowed');
    }
    return response;
  };
}
