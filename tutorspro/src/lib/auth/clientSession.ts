import { getUsersApiBase } from './config';

const TOKEN_STORAGE_KEYS = ['token', 'accessToken', 'authToken', 'scholars_ng_token'] as const;

export function getStoredAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  for (const key of TOKEN_STORAGE_KEYS) {
    const val = localStorage.getItem(key);
    if (val) return val;
  }
  return sessionStorage.getItem('authToken');
}

export function getStoredRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('refreshToken') || localStorage.getItem('refresh_token');
}

export function writeLocalTokens(accessToken: string, refreshToken?: string | null) {
  if (typeof window === 'undefined') return;
  localStorage.setItem('token', accessToken);
  localStorage.setItem('accessToken', accessToken);
  localStorage.setItem('authToken', accessToken);
  if (refreshToken) {
    localStorage.setItem('refreshToken', refreshToken);
  }
}

export function clearLocalTokens() {
  if (typeof window === 'undefined') return;
  for (const key of [...TOKEN_STORAGE_KEYS, 'refreshToken', 'refresh_token', 'user']) {
    localStorage.removeItem(key);
  }
  sessionStorage.removeItem('authToken');
}

export async function persistClientSession(accessToken: string, refreshToken?: string | null) {
  writeLocalTokens(accessToken, refreshToken);
  if (typeof window === 'undefined') return;
  try {
    await fetch('/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        access_token: accessToken,
        ...(refreshToken ? { refresh_token: refreshToken } : {}),
      }),
    });
  } catch {
    // Non-fatal if BFF route is temporarily unavailable
  }
}

type RefreshResult = {
  authenticated: boolean;
  access_token?: string;
  refresh_token?: string;
  user?: Record<string, unknown>;
} | null;

let inFlightRefresh: Promise<RefreshResult> | null = null;

export async function refreshFromServiceUsers(): Promise<RefreshResult> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async () => {
    const usersApi = getUsersApiBase();
    const refreshToken = getStoredRefreshToken();
    try {
      const res = await fetch(`${usersApi}/api/v1/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(refreshToken ? { refresh_token: refreshToken } : {}),
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data?.access_token) {
        await persistClientSession(data.access_token, data.refresh_token);
        return { authenticated: true, ...data };
      }
    } catch {
      return null;
    }
    return null;
  })();

  try {
    return await inFlightRefresh;
  } finally {
    inFlightRefresh = null;
  }
}

export async function hydrateClientSession(): Promise<{
  authenticated: boolean;
  access_token?: string;
  user?: Record<string, unknown>;
} | null> {
  if (typeof window === 'undefined') return null;
  const storedToken = getStoredAccessToken();

  try {
    const res = await fetch('/api/auth/session', {
      method: 'GET',
      headers: storedToken ? { Authorization: `Bearer ${storedToken}` } : undefined,
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.access_token) {
        writeLocalTokens(data.access_token, data.refresh_token);
      }
      if (data?.user) {
        localStorage.setItem('user', JSON.stringify(data.user));
      }
      return data;
    }
  } catch {
    // Fall through to direct service_users SSO check
  }

  // Cross-subdomain SSO fallback: check service_users directly with credentials: 'include'
  const usersApi = getUsersApiBase();
  try {
    const meRes = await fetch(`${usersApi}/api/v1/auth/me`, {
      method: 'GET',
      credentials: 'include',
      headers: storedToken ? { Authorization: `Bearer ${storedToken}` } : undefined,
    });
    if (meRes.ok) {
      const data = await meRes.json();
      if (data?.user) {
        localStorage.setItem('user', JSON.stringify(data.user));
      }
      return { authenticated: true, ...data };
    }
  } catch {
    // Fall through to refresh
  }

  const refreshed = await refreshFromServiceUsers();
  if (refreshed?.authenticated) {
    if (refreshed.user) {
      localStorage.setItem('user', JSON.stringify(refreshed.user));
    }
    return refreshed;
  }

  return null;
}

export async function clearClientSession() {
  const usersApi = getUsersApiBase();
  const accessToken = getStoredAccessToken();
  const refreshToken = getStoredRefreshToken();
  clearLocalTokens();

  if (typeof window === 'undefined') return;
  await Promise.allSettled([
    fetch('/api/auth/session', { method: 'DELETE' }),
    fetch(`${usersApi}/api/v1/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify({ refresh_token: refreshToken || '' }),
    }),
  ]);
}

const AUTH_ROUTE_PREFIXES = [
  '/login',
  '/signup',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
];

export function redirectToLogin(loginPath = '/login') {
  if (typeof window === 'undefined') return;
  const pathname = window.location.pathname || '';
  if (AUTH_ROUTE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return;
  }
  const next = encodeURIComponent(`${pathname}${window.location.search || ''}`);
  window.location.replace(`${loginPath}?next=${next}`);
}
