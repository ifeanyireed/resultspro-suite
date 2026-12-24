import axios from 'axios';
import Cookies from 'js-cookie';

export const USERS_API = process.env.NEXT_PUBLIC_USERS_API || '';
export const EXAMS_API = process.env.NEXT_PUBLIC_EXAMS_API || '';

/**
 * Extracts the tenant slug from the current hostname.
 * Handles:
 * - Production subdomains: skillupacademy.resultspro.ng → "skillupacademy"
 * - Dev subdomains:        skillupacademy.localhost:3001 → "skillupacademy"
 * - Plain localhost:        falls back to NEXT_PUBLIC_TENANT_SLUG env var
 */
export function getTenantSlug(): string {
  if (typeof window === 'undefined') return '';

  // 1. If canonical tenant_slug was persisted during login or page load for this host, use it
  const storedSlug = localStorage.getItem('tenant_slug');
  const storedHost = localStorage.getItem('tenant_slug_host');
  if (storedSlug && storedHost === window.location.hostname) {
    return storedSlug;
  }
  
  const hostname = window.location.hostname;
  const platformDomain = process.env.NEXT_PUBLIC_PLATFORM_DOMAIN || 'localhost';

  // Check if it's the platform domain or internal host
  const isPlatform = hostname === 'localhost' || 
                     hostname === platformDomain || 
                     hostname === `coursespro.${platformDomain}` || 
                     hostname.includes('onrender.com') || 
                     hostname === 'www';

  if (isPlatform) {
    return process.env.NEXT_PUBLIC_TENANT_SLUG || '';
  }

  // If it's a custom domain (e.g. learn.skilluplearningacademy.com), return full hostname
  const isCustomDomain = !hostname.includes(platformDomain) && !hostname.includes('localhost');
  if (isCustomDomain) {
    return hostname;
  }

  // Otherwise, extract the subdomain (e.g. skillupacademy.resultspro.ng -> skillupacademy)
  return hostname.split('.')[0];
}

function resolveCookieRootDomain(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const platformDomain = process.env.NEXT_PUBLIC_PLATFORM_DOMAIN || 'localhost';
  const hostname = window.location.hostname;
  if (
    platformDomain !== 'localhost' &&
    (hostname === platformDomain || hostname.endsWith(`.${platformDomain}`))
  ) {
    return `.${platformDomain}`;
  }
  return undefined;
}

const COURSES_AUTH_ROUTES = ['/login', '/signup', '/verify-email', '/apply'];

let inFlightRefresh: Promise<string | null> | null = null;

async function refreshCoursesSession(): Promise<string | null> {
  if (typeof window === 'undefined' || !USERS_API) return null;
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = (async () => {
    const refreshToken =
      localStorage.getItem('refresh_token') || Cookies.get('refresh_token') || '';
    try {
      const res = await axios.post(
        `${USERS_API}/api/v1/auth/refresh`,
        {
          ...(refreshToken ? { refresh_token: refreshToken } : {}),
          tenant_slug: getTenantSlug(),
        },
        {
          withCredentials: true,
          headers: { 'Content-Type': 'application/json' },
        }
      );

      const nextAccessToken = res.data?.access_token || res.data?.token;
      const nextRefreshToken = res.data?.refresh_token;
      if (!nextAccessToken) return null;

      const rootDomain = resolveCookieRootDomain();
      if (rootDomain) {
        Cookies.set('token', nextAccessToken, { expires: 1 / 24, domain: rootDomain, path: '/' });
      } else {
        Cookies.set('token', nextAccessToken, { expires: 1 / 24, path: '/' });
      }
      localStorage.setItem('token', nextAccessToken);

      if (nextRefreshToken) {
        if (rootDomain) {
          Cookies.set('refresh_token', nextRefreshToken, { expires: 7, domain: rootDomain, path: '/' });
        } else {
          Cookies.set('refresh_token', nextRefreshToken, { expires: 7, path: '/' });
        }
        localStorage.setItem('refresh_token', nextRefreshToken);
      }

      import('@/store/useAuthStore')
        .then(({ useAuthStore }) => {
          const currentUser = res.data?.user || useAuthStore.getState().user;
          if (currentUser) {
            useAuthStore.getState().setAuth(currentUser, nextAccessToken, nextRefreshToken);
          }
        })
        .catch(() => {});

      return nextAccessToken;
    } catch {
      return null;
    }
  })();

  try {
    return await inFlightRefresh;
  } finally {
    inFlightRefresh = null;
  }
}

function clearCoursesAuthAndRedirect() {
  if (typeof window === 'undefined') return;
  const rootDomain = resolveCookieRootDomain();
  if (rootDomain) {
    Cookies.remove('token', { domain: rootDomain, path: '/' });
    Cookies.remove('refresh_token', { domain: rootDomain, path: '/' });
  }
  Cookies.remove('token', { path: '/' });
  Cookies.remove('token');
  Cookies.remove('refresh_token', { path: '/' });
  Cookies.remove('refresh_token');
  localStorage.removeItem('token');
  localStorage.removeItem('refresh_token');

  import('@/store/useAuthStore')
    .then(({ useAuthStore }) => {
      useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    })
    .catch(() => {});

  const pathname = window.location.pathname || '';
  if (COURSES_AUTH_ROUTES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return;
  }
  const next = encodeURIComponent(`${pathname}${window.location.search || ''}`);
  window.location.replace(`/login?next=${next}`);
}

function attachRefreshResponseInterceptor(client: ReturnType<typeof axios.create>) {
  client.interceptors.response.use(
    (response) => response,
    async (error) => {
      // Only clear auth on explicit token/session failures, not on tenant resolution issues
      const errorStr = JSON.stringify(error.response?.data || {}).toLowerCase();
      const isTenantIssue = errorStr.includes('tenant');
      const originalRequest = error.config;
      const reqUrl = String(originalRequest?.url || '');
      const isAuthEndpoint =
        reqUrl.includes('/auth/login') ||
        reqUrl.includes('/auth/signup') ||
        reqUrl.includes('/auth/refresh');

      if (
        error.response?.status === 401 &&
        !isTenantIssue &&
        typeof window !== 'undefined' &&
        originalRequest &&
        !originalRequest._retry &&
        !isAuthEndpoint
      ) {
        const hadAuth = Boolean(
          originalRequest.headers?.Authorization ||
            Cookies.get('token') ||
            localStorage.getItem('token') ||
            localStorage.getItem('refresh_token') ||
            Cookies.get('refresh_token')
        );

        if (hadAuth) {
          originalRequest._retry = true;
          const refreshedToken = await refreshCoursesSession();
          if (refreshedToken) {
            originalRequest.headers = originalRequest.headers || {};
            originalRequest.headers.Authorization = `Bearer ${refreshedToken}`;
            return client(originalRequest);
          }
          clearCoursesAuthAndRedirect();
        }
      }

      return Promise.reject(error);
    }
  );
}

const api = axios.create({
  baseURL: USERS_API,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = typeof window !== 'undefined' ? (Cookies.get('token') || localStorage.getItem('token')) : null;
  const domain = getTenantSlug();
  
  if (!config.headers) {
      config.headers = {} as any;
  }
  (config.headers as any)['X-Tenant-Domain'] = domain;
  
  if (token) {
    (config.headers as any)['Authorization'] = `Bearer ${token}`;
  }
  return config;
});

attachRefreshResponseInterceptor(api);

export const COURSES_API = process.env.NEXT_PUBLIC_COURSES_API || '';

export const coursesApi = axios.create({
  baseURL: COURSES_API,
  headers: {
    'Content-Type': 'application/json',
  },
});

coursesApi.interceptors.request.use((config) => {
  const token = typeof window !== 'undefined' ? (Cookies.get('token') || localStorage.getItem('token')) : null;
  const domain = getTenantSlug();
  
  if (!config.headers) {
      config.headers = {} as any;
  }
  (config.headers as any)['X-Tenant-Domain'] = domain;
  
  if (token) {
    (config.headers as any)['Authorization'] = `Bearer ${token}`;
  }
  return config;
});

attachRefreshResponseInterceptor(coursesApi);

export default api;
