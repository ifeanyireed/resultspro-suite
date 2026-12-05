import { jwtVerify, type JWTPayload } from 'jose';

export const ACCESS_COOKIE_NAME = 'rp_access_token';
export const REFRESH_COOKIE_NAME = 'rp_refresh_token';
export const LEGACY_TOKEN_COOKIES = ['token', 'accessToken', 'authToken'] as const;

export interface ServiceUsersJwtPayload extends JWTPayload {
  sub?: string;
  jti?: string;
  email?: string;
  name?: string;
  roles?: string[];
  tenants?: Record<string, { id: string; role: string }>;
  tenant_id?: string;
  tenant_slug?: string;
  has_ican?: boolean;
  coin_balance?: number;
}

export function getUsersApiBase(): string {
  return (
    process.env.NEXT_PUBLIC_USERS_API ||
    process.env.NEXT_PUBLIC_PLAYER_SERVICE_URL ||
    process.env.USERS_API_URL ||
    'https://resultspro-service-users.onrender.com'
  ).replace(/\/+$/, '');
}

function getJwtSecretBytes(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ||
    process.env.AUTH_JWT_SECRET ||
    'resultspro-central-secret-key-change-in-production';
  return new TextEncoder().encode(secret);
}

export async function verifyServiceUsersJwt(
  token: string | undefined | null
): Promise<{ valid: boolean; payload: ServiceUsersJwtPayload | null }> {
  if (!token || typeof token !== 'string') {
    return { valid: false, payload: null };
  }
  const trimmed = token.replace(/^Bearer\s+/i, '').trim();
  if (!trimmed || trimmed.split('.').length !== 3) {
    return { valid: false, payload: null };
  }

  try {
    const { payload } = await jwtVerify(trimmed, getJwtSecretBytes(), {
      algorithms: ['HS256'],
    });
    const typed = payload as ServiceUsersJwtPayload;
    if (typed.iss && typed.iss !== 'service_users.resultspro.ng') {
      return { valid: false, payload: null };
    }
    if (!typed.sub) {
      return { valid: false, payload: null };
    }
    return { valid: true, payload: typed };
  } catch {
    return { valid: false, payload: null };
  }
}

export function extractTokenFromCookieGetter(
  getCookie: (name: string) => { value: string } | undefined
): string | null {
  const primary = getCookie(ACCESS_COOKIE_NAME)?.value;
  if (primary) return primary;
  for (const name of LEGACY_TOKEN_COOKIES) {
    const val = getCookie(name)?.value;
    if (val) return val;
  }
  return null;
}
