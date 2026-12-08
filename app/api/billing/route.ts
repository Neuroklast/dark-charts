import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-auth';
import { ApiError, withErrorHandler } from '@/lib/errors';
import { createServiceRoleSupabaseClient } from '@/lib/supabase/server';
import { billingEnabled, listEntitlements, findBillingCustomer, requireBilling } from '@/lib/billing/service';
import { billingPrices, BILLING_PRODUCTS, canPurchase } from '@/lib/billing/products';

export const dynamic = 'force-dynamic';
export const GET = withErrorHandler(async (req: NextRequest) => {
  const auth = await requireAuth(req);
  if (auth.isDemo) throw new ApiError(403, 'Demo account');
  if (!billingEnabled()) return NextResponse.json({ enabled: false, products: [], active: [], hasCustomer: false });
  const db = createServiceRoleSupabaseClient();
  const prices = billingPrices();
  const stripe = requireBilling();
  const products = await Promise.all(BILLING_PRODUCTS.filter(p => canPurchase(auth.role, p) && prices[p]).map(async product => {
    const price = await stripe.prices.retrieve(prices[product]!);
    return { product, amount: price.unit_amount, currency: price.currency, interval: price.recurring?.interval,
      intervalCount: price.recurring?.interval_count, available: price.active && price.type === 'recurring' && price.unit_amount !== null };
  }));
  return NextResponse.json({ enabled: true, products: products.filter(p => p.available),
    active: await listEntitlements(db, auth.userId), hasCustomer: Boolean(await findBillingCustomer(db, auth.userId)) },
    { headers: { 'Cache-Control': 'private, no-store' } });
});
