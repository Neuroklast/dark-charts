import { describe, expect, it } from 'vitest';
import { canPurchase, entitledProducts, BILLING_PRODUCTS } from './products';
describe('independent commercial entitlements', () => {
  it('only offers role-appropriate analytics', () => {
    expect(canPurchase('FAN', 'artist_airplay')).toBe(false);
    expect(canPurchase('BAND', 'artist_airplay')).toBe(true);
    expect(canPurchase('LABEL', 'label_airplay')).toBe(true);
    expect(canPurchase('DJ', 'supporter')).toBe(true);
  });
  it('does not grant unpaid, canceled or unknown prices', () => {
    const prices = { supporter: 'price_s', artist_airplay: 'price_a', label_airplay: 'price_l', data_api: 'price_d' };
    expect(entitledProducts([
      { status: 'active', priceIds: ['price_s'] },
      { status: 'past_due', priceIds: ['price_a'] },
      { status: 'canceled', priceIds: ['price_l'] },
      { status: 'active', priceIds: ['price_other'] },
    ], prices)).toEqual(['supporter']);
  });
  it('never exposes a voting or ranking product', () => {
    expect(BILLING_PRODUCTS).toEqual(['supporter', 'artist_airplay', 'label_airplay', 'data_api']);
  });
});
