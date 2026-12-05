import { NextRequest, NextResponse } from 'next/server';
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  LEGACY_TOKEN_COOKIES,
  extractTokenFromCookieGetter,
  getUsersApiBase,
  verifyServiceUsersJwt,
} from '@/lib/auth/jwt';

function buildCookieOptions(req: NextRequest, maxAgeSeconds: number) {
  const isHttps =
    req.nextUrl.protocol === 'https:' ||
    req.headers.get('x-forwarded-proto') === 'https';
  const domain = process.env.COOKIE_DOMAIN || undefined;

  return {
    httpOnly: true,
    secure: isHttps && (process.env.NODE_ENV === 'production' || Boolean(domain)),
    sameSite: 'lax' as const,
    path: '/',
    maxAge: maxAgeSeconds,
    ...(domain ? { domain } : {}),
  };
}

function setSessionCookies(
  res: NextResponse,
  req: NextRequest,
  accessToken: string,
  refreshToken?: string
) {
  res.cookies.set(ACCESS_COOKIE_NAME, accessToken, buildCookieOptions(req, 86400));
  if (refreshToken) {
    res.cookies.set(REFRESH_COOKIE_NAME, refreshToken, buildCookieOptions(req, 7 * 86400));
  }
}

function clearSessionCookies(res: NextResponse, req: NextRequest) {
  const opts = { ...buildCookieOptions(req, 0), maxAge: 0 };
  res.cookies.set(ACCESS_COOKIE_NAME, '', opts);
  res.cookies.set(REFRESH_COOKIE_NAME, '', opts);
  for (const name of [...LEGACY_TOKEN_COOKIES, 'user_role', 'active_tenant_id', 'active_tenant_slug']) {
    res.cookies.set(name, '', { path: '/', maxAge: 0 });
  }
}

export async function GET(req: NextRequest) {
  const usersApi = getUsersApiBase();
  const authHeader = req.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : null;
  const cookieAccessToken = extractTokenFromCookieGetter((name) => req.cookies.get(name));
  const accessToken = bearerToken || cookieAccessToken;
  const refreshToken = req.cookies.get(REFRESH_COOKIE_NAME)?.value || null;

  if (accessToken) {
    const { valid } = await verifyServiceUsersJwt(accessToken);
    if (valid) {
      try {
        const meRes = await fetch(`${usersApi}/api/v1/auth/me`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            ...(req.headers.get('x-tenant-id')
              ? { 'X-Tenant-ID': req.headers.get('x-tenant-id')! }
              : {}),
            ...(req.headers.get('x-tenant-slug')
              ? { 'X-Tenant-Slug': req.headers.get('x-tenant-slug')! }
              : {}),
          },
          cache: 'no-store',
        });

        if (meRes.ok) {
          const data = await meRes.json();
          return NextResponse.json({
            ...data,
            authenticated: true,
            access_token: accessToken,
          });
        }
      } catch {
        // Fall through to refresh attempt if service_users is unreachable
      }
    }
  }

  if (refreshToken) {
    try {
      const refreshRes = await fetch(`${usersApi}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
        cache: 'no-store',
      });

      if (refreshRes.ok) {
        const data = await refreshRes.json();
        const res = NextResponse.json({
          ...data,
          authenticated: true,
        });
        if (data.access_token) {
          setSessionCookies(res, req, data.access_token, data.refresh_token);
        }
        return res;
      }
    } catch {
      // Ignore and clear cookies below
    }
  }

  const unauth = NextResponse.json({ authenticated: false }, { status: 401 });
  clearSessionCookies(unauth, req);
  return unauth;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const accessToken = typeof body?.access_token === 'string' ? body.access_token.trim() : '';
    const refreshToken = typeof body?.refresh_token === 'string' ? body.refresh_token.trim() : undefined;

    if (!accessToken) {
      return NextResponse.json({ error: 'access_token is required' }, { status: 400 });
    }

    const { valid, payload } = await verifyServiceUsersJwt(accessToken);
    if (!valid || !payload) {
      return NextResponse.json({ error: 'Invalid or expired access_token' }, { status: 401 });
    }

    const res = NextResponse.json({
      authenticated: true,
      user_id: payload.sub,
      roles: payload.roles || [],
      tenants: payload.tenants || {},
      tenant_id: payload.tenant_id || '',
      tenant_slug: payload.tenant_slug || '',
    });
    setSessionCookies(res, req, accessToken, refreshToken);
    return res;
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const usersApi = getUsersApiBase();
  const accessToken = extractTokenFromCookieGetter((name) => req.cookies.get(name));
  const refreshToken = req.cookies.get(REFRESH_COOKIE_NAME)?.value || '';

  try {
    await fetch(`${usersApi}/api/v1/auth/logout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: 'no-store',
    });
  } catch {
    // Best-effort revocation on service_users
  }

  const res = NextResponse.json({ authenticated: false, message: 'Logged out' });
  clearSessionCookies(res, req);
  return res;
}
