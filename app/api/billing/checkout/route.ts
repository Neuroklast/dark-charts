import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/api-auth';
import { ApiError, withErrorHandler } from '@/lib/errors';
import { createServiceRoleSupabaseClient } from '@/lib/supabase/server';
import { billingPrices, BILLING_PRODUCTS, canPurchase } from '@/lib/billing/products';
import { getOrCreateBillingCustomer, listEntitlements, requireBilling } from '@/lib/billing/service';
import { getAppBaseUrl } from '@/lib/stripe';

export const runtime = 'nodejs';
export const POST = withErrorHandler(async (req: NextRequest) => {
  const auth = await requireAuth(req);
  const { product } = z.object({ product: z.enum(BILLING_PRODUCTS) }).parse(await req.json());
  if (auth.isDemo || !canPurchase(auth.role, product)) throw new ApiError(403, 'Product unavailable for this account');
  const stripe = requireBilling();
  const priceId = billingPrices()[product];
  if (!priceId) throw new ApiError(503, 'Product not configured');
  const price = await stripe.prices.retrieve(priceId);
  if (!price.active || price.type !== 'recurring' || price.unit_amount === null) throw new ApiError(503, 'Product not available');
  const db = createServiceRoleSupabaseClient();
  const customer = await getOrCreateBillingCustomer(db, auth.userId, auth.email);
  if ((await listEntitlements(db, auth.userId)).includes(product)) throw new ApiError(409, 'Subscription already active');
  // Do not open a second subscription checkout while an existing one is open.
  for await (const session of stripe.checkout.sessions.list({ customer, status: 'open', limit: 100 })) {
    if (session.mode === 'subscription' && session.metadata?.product === product && session.url) {
      return NextResponse.json({ checkoutUrl: session.url });
    }
  }
  const url = getAppBaseUrl();
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription', customer, line_items: [{ price: priceId, quantity: 1 }],
    client_reference_id: auth.userId, metadata: { product },
    success_url: url + '/membership?checkout=returned', cancel_url: url + '/membership',
  }, { idempotencyKey: 'dark-charts-checkout-' + auth.userId + '-' + product + '-' + Math.floor(Date.now() / 60_000) });
  if (!session.url) throw new Error('Missing Stripe Checkout URL');
  return NextResponse.json({ checkoutUrl: session.url });
});
