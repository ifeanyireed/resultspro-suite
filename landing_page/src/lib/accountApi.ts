export interface AccountProfile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  sex: string;
  date_of_birth: string;
  address: string;
  avatar_url: string;
  account_status: string;
  mfa_enabled: boolean;
  referral_code: string;
  coin_balance: number;
  created_at: string;
}

export interface AccountWorkspace {
  tenant_id: string;
  tenant_name: string;
  slug: string;
  subscription_tier: string;
  role: string;
  is_admin: boolean;
}

export interface AccountSubscription {
  id: string;
  source: string;
  app_module: string;
  plan_name: string;
  status: string;
  billing_cycle?: string;
  price?: string;
  renewal_or_expiry_at?: string;
  tenant_id?: string;
  tenant_name?: string;
  can_cancel: boolean;
  can_manage_billing: boolean;
}

export interface AccountPaymentIntent {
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
  provider: string;
  status: string;
  fulfillment_status: string;
  paid_at?: string;
  created_at?: string;
}

export interface AccountWallet {
  total_earned_ngn: number;
  total_withdrawn_ngn: number;
  available_balance_ngn: number;
  coin_balance: number;
}

export interface AccountOverview {
  success: boolean;
  profile: AccountProfile;
  workspaces: AccountWorkspace[];
  subscriptions: AccountSubscription[];
  payments: AccountPaymentIntent[];
  wallet: AccountWallet;
  error?: string;
}

export function getUsersApiBase(): string {
  return (
    process.env.NEXT_PUBLIC_USERS_API ||
    process.env.NEXT_PUBLIC_PLAYER_SERVICE_URL ||
    'https://resultspro-service-users.onrender.com'
  ).replace(/\/+$/, '');
}

export function sanitizeReturnToUrl(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.toLowerCase();
    const isLocal = host === 'localhost' || host === '127.0.0.1';
    if (!isLocal && parsed.protocol !== 'https:') return null;
    if (
      isLocal ||
      host === 'resultspro.ng' ||
      host.endsWith('.resultspro.ng') ||
      host === 'scholars.ng' ||
      host.endsWith('.scholars.ng')
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

async function authFetch(path: string, token: string, init?: RequestInit) {
  const res = await fetch(`${getUsersApiBase()}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: any = new Error(data.error || data.message || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function exchangeSSOCode(code: string) {
  const res = await fetch(`${getUsersApiBase()}/api/v1/auth/sso-exchange`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'SSO handoff failed');
  }
  return data;
}

export function fetchAccountOverview(token: string): Promise<AccountOverview> {
  return authFetch('/api/v1/account/overview', token, { method: 'GET' });
}

export function updateAccountProfile(
  token: string,
  payload: { full_name?: string; phone?: string; sex?: string; date_of_birth?: string; address?: string }
) {
  return authFetch('/api/v1/auth/update-profile', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function changeAccountPassword(token: string, oldPassword: string, newPassword: string) {
  return authFetch('/api/v1/auth/change-password', token, {
    method: 'POST',
    body: JSON.stringify({ old_password: oldPassword, new_password: newPassword }),
  });
}

export function changeAccountEmail(token: string, newEmail: string) {
  return authFetch('/api/v1/auth/change-email', token, {
    method: 'POST',
    body: JSON.stringify({ new_email: newEmail }),
  });
}

export function setupAccountMFA(token: string): Promise<{ secret: string; url: string }> {
  return authFetch('/api/v1/auth/mfa/setup', token, { method: 'POST' });
}

export function verifyAccountMFA(token: string, code: string) {
  return authFetch('/api/v1/auth/mfa/verify', token, {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export function disableAccountMFA(token: string, code: string) {
  return authFetch('/api/v1/auth/mfa/disable', token, {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export function logoutAllDevices(token: string) {
  return authFetch('/api/v1/auth/logout-all', token, { method: 'POST' });
}

export function cancelAccountSubscription(
  token: string,
  payload: { subscription_id: string; source: string; password?: string; mfa_code?: string }
) {
  return authFetch('/api/v1/account/subscriptions/cancel', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
