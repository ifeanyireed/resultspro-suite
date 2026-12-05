import { create } from 'zustand';
import {
  clearClientSession,
  getStoredAccessToken,
  hydrateClientSession,
  persistClientSession,
} from '@/lib/auth/clientSession';

interface User {
  id: string;
  email: string;
  full_name: string | null;
  name?: string | null;
  avatar_url: string | null;
  avatarUrl?: string | null;
  role: 'SUPERADMIN' | 'PLATFORM_ADMIN' | 'SCHOOL_ADMIN' | 'ADMIN' | 'TUTOR' | 'PARENT' | 'STUDENT';
  school_id?: string;
  class_id?: string;
  account_status: string;
  mfa_enabled: boolean;
  createdAt: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  setAuth: (user: User, token: string, refreshToken?: string | null) => void;
  logout: () => void;
  updateUser: (user: Partial<User>) => void;
  fetchUser: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => {
  const token = typeof window !== 'undefined' ? getStoredAccessToken() : null;
  const storedUser = typeof window !== 'undefined' ? localStorage.getItem('user') : null;
  let user: User | null = null;
  if (storedUser) {
    try {
      user = JSON.parse(storedUser);
    } catch {
      user = null;
    }
  }

  return {
    user,
    token,
    isAuthenticated: !!token && !!user,
    setAuth: (user, token, refreshToken) => {
      void persistClientSession(token, refreshToken);
      if (typeof window !== 'undefined') {
        localStorage.setItem('user', JSON.stringify(user));
      }
      set({ user, token, isAuthenticated: true });
    },
    logout: () => {
      void clearClientSession().finally(() => {
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
      });
      set({ user: null, token: null, isAuthenticated: false });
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
            token: nextToken,
            isAuthenticated: true,
          });
        } else {
          set({ user: null, token: null, isAuthenticated: false });
        }
      } catch (err) {
        console.error('Failed to hydrate user session:', err);
      }
    }
  };
});
