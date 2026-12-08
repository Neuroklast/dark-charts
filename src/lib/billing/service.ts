import { ApiError } from '@/lib/errors';
import { getStripe } from '@/lib/stripe';
import type { AppSupabaseClient } from '@/types/supabase-client';
import { billingPrices, entitledProducts, type BillingProduct } from './products';

export function billingEnabled(): boolean {
  return process.env.BILLING_ENABLED === 'true';
}
export function requireBilling() {
  const stripe = getStripe();
  if (!billingEnabled() || !stripe) throw new ApiError(503, 'Billing is not available');
  return stripe;
}
export async function findBillingCustomer(db: AppSupabaseClient, userId: string): Promise<string | null> {
  const { data, error } = await db.from('billing_customers').select('stripe_customer_id').eq('user_id', userId).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.stripe_customer_id ?? null;
}
export async function getOrCreateBillingCustomer(db: AppSupabaseClient, userId: string, email?: string): Promise<string> {
  const existing = await findBillingCustomer(db, userId);
  if (existing) return existing;
  const customer = await requireBilling().customers.create({ email, metadata: { darkChartsUserId: userId } }, {
    idempotencyKey: 'dark-charts-customer-' + userId,
  });
  const { error } = await db.from('billing_customers').upsert({ user_id: userId, stripe_customer_id: customer.id },
    { onConflict: 'user_id', ignoreDuplicates: true });
  if (error) throw new Error(error.message);
  const stored = await findBillingCustomer(db, userId);
  if (!stored) throw new Error('Billing customer was not stored');
  return stored;
}
/** Stripe is authoritative. No checkout redirect or client payload grants access. */
export async function listEntitlements(db: AppSupabaseClient, userId: string): Promise<BillingProduct[]> {
  if (!billingEnabled()) return [];
  const customer = await findBillingCustomer(db, userId);
  if (!customer) return [];
  const stripe = requireBilling();
  const subscriptions: { status: string; priceIds: string[] }[] = [];
  for await (const sub of stripe.subscriptions.list({ customer, status: 'active', limit: 100 })) {
    const priceIds: string[] = [];
    for await (const item of stripe.subscriptionItems.list({ subscription: sub.id, limit: 100 })) priceIds.push(item.price.id);
    subscriptions.push({ status: sub.status, priceIds });
  }
  return entitledProducts(subscriptions, billingPrices());
}
export async function requireEntitlement(db: AppSupabaseClient, userId: string, product: BillingProduct): Promise<void> {
  if (!(await listEntitlements(db, userId)).includes(product)) throw new ApiError(403, 'Subscription required', 'SUBSCRIPTION_REQUIRED');
}
