export const BILLING_PRODUCTS = ['supporter', 'artist_airplay', 'label_airplay', 'data_api'] as const;
export type BillingProduct = typeof BILLING_PRODUCTS[number];
export type BillingPrices = Partial<Record<BillingProduct, string>>;
export function billingPrices(): BillingPrices {
  return {
    supporter: process.env.STRIPE_PRICE_SUPPORTER,
    artist_airplay: process.env.STRIPE_PRICE_ARTIST_AIRPLAY,
    label_airplay: process.env.STRIPE_PRICE_LABEL_AIRPLAY,
    data_api: process.env.STRIPE_PRICE_DATA_API,
  };
}
export function canPurchase(role: string | undefined, product: BillingProduct): boolean {
  const normalized = role?.toUpperCase();
  if (product === 'artist_airplay') return normalized === 'BAND';
  if (product === 'label_airplay') return normalized === 'LABEL';
  return Boolean(normalized && ['FAN', 'DJ', 'BAND', 'LABEL'].includes(normalized));
}
export function entitledProducts(subscriptions: { status: string; priceIds: string[] }[], prices: BillingPrices): BillingProduct[] {
  const activePrices = new Set(subscriptions.filter(s => s.status === 'active').flatMap(s => s.priceIds));
  return BILLING_PRODUCTS.filter(p => Boolean(prices[p] && activePrices.has(prices[p]!)));
}
