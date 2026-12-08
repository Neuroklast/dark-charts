import { describe, expect, it } from 'vitest';
import { newApiKey, hashApiKey } from './apiKeys';
describe('commercial API keys', () => {
  it('uses independent high entropy secrets and stores only digests', () => {
    const a = newApiKey(), b = newApiKey();
    expect(a).toMatch(/^dc_live_[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
    expect(hashApiKey(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashApiKey(a)).not.toBe(hashApiKey(b));
  });
});
