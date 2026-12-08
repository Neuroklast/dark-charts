import { describe, expect, it, vi } from 'vitest';
import { createTrustedRadioFetch, trustedRadioOrigins } from './trustedRadioFetch';
describe('trusted radio fetch', () => {
  it('rejects unapproved origins and redirects, and validates every actual request', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, {status: 302}));
    const validate = vi.fn(async () => undefined);
    const safeFetch = createTrustedRadioFetch(trustedRadioOrigins('https://radio.example'), fetchImpl, validate);
    await expect(safeFetch('http://localhost/')).rejects.toThrow();
    await expect(safeFetch('https://radio.example.evil.test/')).rejects.toThrow();
    await expect(safeFetch('https://radio.example/live')).rejects.toThrow();
    expect(validate).toHaveBeenCalledTimes(1);
    expect(fetchImpl).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({redirect: 'manual'}));
  });
});
