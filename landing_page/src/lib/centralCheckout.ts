export interface CheckoutQuoteBreakdown {
  base_amount_kobo: number;
  discount_kobo: number;
  subtotal_kobo: number;
  vat_kobo: number;
  gateway_fee_kobo: number;
  platform_fee_kobo: number;
  total_amount_kobo: number;
  currency: string;
  base_amount_ngn?: number;
  total_amount_ngn?: number;
}

export interface CheckoutQuoteRequest {
  app_module: string;
  payment_type:
    | 'subscription'
    | 'pack_entitlement'
    | 'school_fee'
    | 'tutor_booking'
    | 'cohort_enrollment'
    | 'voice_topup'
    | 'ai_credits';
  resource_id: string;
  billing_cycle?: 'monthly' | 'annual' | 'once';
  discount_code?: string;
  tenant_id?: string;
  units?: number;
  amount?: number;
}

export interface CheckoutSessionRequest extends CheckoutQuoteRequest {
  payer_email?: string;
  callback_url?: string;
  idempotency_key?: string;
  force_card?: boolean;
}

export interface CheckoutSessionResponse {
  success: boolean;
  idempotent_replay?: boolean;
  intent_id?: string;
  reference?: string;
  checkout_url?: string;
  authorization_url?: string;
  access_code?: string;
  settlement_mode?: string;
  status?: string;
  fulfillment?: string;
  breakdown?: CheckoutQuoteBreakdown;
  error?: string;
}

export interface VerifiedCheckoutIntent {
  id: string;
  reference: string;
  app_module: string;
  payment_type: string;
  tenant_id?: string;
  resource_id: string;
  billing_cycle?: string;
  settlement_mode: string;
  base_amount_kobo: number;
  discount_kobo: number;
  vat_kobo: number;
  gateway_fee_kobo: number;
  total_amount_kobo: number;
  currency: string;
  status: string;
  fulfillment_status: string;
  paid_at?: string;
}

function getUsersApiBase(): string {
  return (
    process.env.NEXT_PUBLIC_USERS_API ||
    process.env.NEXT_PUBLIC_PLAYER_SERVICE_URL ||
    'https://resultspro-service-users.onrender.com'
  ).replace(/\/+$/, '');
}

export async function getCheckoutQuote(
  payload: CheckoutQuoteRequest
): Promise<{ success: boolean; settlement_mode?: string; breakdown?: CheckoutQuoteBreakdown; error?: string }> {
  const res = await fetch(`${getUsersApiBase()}/api/v1/checkout/quote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function createCheckoutSession(
  payload: CheckoutSessionRequest,
  accessToken?: string
): Promise<CheckoutSessionResponse> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  const res = await fetch(`${getUsersApiBase()}/api/v1/checkout/sessions`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function verifyCheckoutSession(
  reference: string
): Promise<{ success: boolean; intent?: VerifiedCheckoutIntent; error?: string }> {
  const res = await fetch(
    `${getUsersApiBase()}/api/v1/checkout/sessions/${encodeURIComponent(reference)}/verify`,
    { method: 'POST' }
  );
  return res.json();
}

export async function startCentralCheckout(
  payload: CheckoutSessionRequest,
  accessToken?: string
): Promise<CheckoutSessionResponse> {
  const session = await createCheckoutSession(payload, accessToken);
  if (session.success && (session.checkout_url || session.authorization_url) && typeof window !== 'undefined') {
    window.location.href = session.checkout_url || session.authorization_url || '';
  }
  return session;
}
