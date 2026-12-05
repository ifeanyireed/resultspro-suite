import { create } from 'zustand';
import { extractTenantIdFromJwt } from '../lib/api';
import { Role } from '../lib/roles';
import {
  clearClientSession,
  getStoredAccessToken,
  getStoredRefreshToken,
  hydrateClientSession,
  persistClientSession,
} from '../lib/auth/clientSession';

interface User {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  tenant_id?: string;
  tenant_slug?: string;
  school_id?: string;
  class_id?: string;
  account_status: string;
  created_at: string;
  phone?: string;
  sex?: string;
  date_of_birth?: string;
  address?: string;
  avatar_url?: string;
  mfa_enabled: boolean;
  auth_provider: string;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  setAuth: (user: User, accessToken: string, refreshToken?: string | null) => void;
  logout: () => void;
  updateUser: (user: Partial<User>) => void;
  fetchUser: () => Promise<void>;
}

const ALLOW_DEMO_AUTH = process.env.NEXT_PUBLIC_ALLOW_DEMO_AUTH === 'true';

export const useAuthStore = create<AuthState>((set) => {
  const accessToken = typeof window !== 'undefined' ? getStoredAccessToken() : null;
  const refreshToken = typeof window !== 'undefined' ? getStoredRefreshToken() : null;
  const storedUser = typeof window !== 'undefined' ? localStorage.getItem('user') : null;

  let user: User | null = null;
  if (storedUser && storedUser !== 'undefined') {
    try {
      user = JSON.parse(storedUser);
    } catch (e) {
      console.error('Failed to parse user from localStorage:', e);
      if (typeof window !== 'undefined') localStorage.removeItem('user');
    }
  }

  if (!user && ALLOW_DEMO_AUTH) {
    user = {
      id: 'mock-bypass-123',
      email: 'mock@student.com',
      full_name: 'Demo Student',
      role: Role.STUDENT,
      account_status: 'active',
      created_at: new Date().toISOString(),
      mfa_enabled: false,
      auth_provider: 'local',
    };
  }

  return {
    user,
    accessToken,
    refreshToken,
    isAuthenticated: Boolean((accessToken && user) || (ALLOW_DEMO_AUTH && user)),
    setAuth: (user, accessToken, refreshToken) => {
      void persistClientSession(accessToken, refreshToken);
      const resolvedTenantId =
        user?.tenant_id ||
        user?.school_id ||
        user?.tenant_slug ||
        extractTenantIdFromJwt(accessToken);
      const enrichedUser = resolvedTenantId
        ? { ...user, tenant_id: resolvedTenantId, school_id: user?.school_id || resolvedTenantId }
        : user;
      if (typeof window !== 'undefined') {
        localStorage.setItem('user', JSON.stringify(enrichedUser));
        if (resolvedTenantId) {
          localStorage.setItem('tenantId', resolvedTenantId);
          localStorage.setItem('x-tenant-id', resolvedTenantId);
        }
      }
      set({
        user: enrichedUser,
        accessToken,
        refreshToken: refreshToken || null,
        isAuthenticated: true,
      });
    },
    logout: () => {
      void clearClientSession().finally(() => {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('tenantId');
          localStorage.removeItem('x-tenant-id');
          window.location.href = '/login';
        }
      });
      set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false });
    },
    updateUser: (updatedUser) =>
      set((state) => {
        const newUser = state.user ? { ...state.user, ...updatedUser } : null;
        if (newUser && typeof window !== 'undefined') {
          localStorage.setItem('user', JSON.stringify(newUser));
        }
        return { user: newUser };
      }),
    fetchUser: async () => {
      try {
        const session = await hydrateClientSession();
        if (session?.authenticated && session.user) {
          const nextToken = session.access_token || getStoredAccessToken();
          set({
            user: session.user as unknown as User,
            accessToken: nextToken,
            refreshToken: getStoredRefreshToken(),
            isAuthenticated: true,
          });
        } else if (!ALLOW_DEMO_AUTH) {
          set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false });
        }
      } catch (err) {
        console.error('Failed to hydrate user session:', err);
      }
    },
  };
});
