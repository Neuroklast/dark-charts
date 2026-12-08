import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-auth';
import { ApiError, withErrorHandler } from '@/lib/errors';
import { createServiceRoleSupabaseClient } from '@/lib/supabase/server';
import { findBillingCustomer, requireBilling } from '@/lib/billing/service';
import { getAppBaseUrl } from '@/lib/stripe';
export const POST = withErrorHandler(async (req: NextRequest) => {
  const auth = await requireAuth(req);
  if (auth.isDemo) throw new ApiError(403, 'Demo account');
  const stripe = requireBilling();
  const customer = await findBillingCustomer(createServiceRoleSupabaseClient(), auth.userId);
  if (!customer) throw new ApiError(404, 'No billing account');
  const session = await stripe.billingPortal.sessions.create({ customer, return_url: getAppBaseUrl() + '/membership' });
  return NextResponse.json({ portalUrl: session.url });
});
