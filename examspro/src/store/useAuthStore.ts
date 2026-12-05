import { create } from 'zustand';
import Cookies from 'js-cookie';
import {
  clearClientSession,
  getStoredAccessToken,
  hydrateClientSession,
  persistClientSession,
} from '@/lib/auth/clientSession';

interface User {
  id: string;
  email: string;
  name: string | null;
  avatarUrl?: string | null;
  coinBalance?: number;
  eloRating?: number;
  streakCurrent?: number;
  referralCode?: string;
  isPremium?: boolean;
  premiumExpiresAt?: string;
  hasIcan?: boolean;
  icanExpiresAt?: string;
  icanPlan?: string;
  isAdmin?: boolean;
  role?: string;
  emailNotifications?: boolean;
  pushNotifications?: boolean;
  targetExams?: string;
  isPublic?: boolean;
  twoFactorEnabled?: boolean;
  createdAt?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  setAuth: (user: User, token: string, refreshToken?: string | null) => void;
  clearAuth: () => void;
  logout: () => void;
  updateUser: (user: Partial<User>) => void;
  fetchUser: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => {
  const token =
    typeof window !== 'undefined'
      ? Cookies.get('token') || getStoredAccessToken() || null
      : null;

  return {
    user: null,
    token,
    isAuthenticated: !!token,
    setAuth: (user, token, refreshToken) => {
      Cookies.set('token', token, { expires: 7 });
      void persistClientSession(token, refreshToken);
      if (typeof window !== 'undefined') {
        localStorage.setItem('user', JSON.stringify(user));
      }
      set({ user, token, isAuthenticated: true });
    },
    clearAuth: () => {
      Cookies.remove('token');
      void clearClientSession();
      set({ user: null, token: null, isAuthenticated: false });
    },
    logout: () => {
      Cookies.remove('token');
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
        return { user: newUser };
      }),
    fetchUser: async () => {
      try {
        const session = await hydrateClientSession();
        if (session?.authenticated && session.user) {
          const nextToken = session.access_token || Cookies.get('token') || getStoredAccessToken();
          if (nextToken) {
            Cookies.set('token', nextToken, { expires: 7 });
          }
          set({
            user: session.user as unknown as User,
            token: nextToken,
            isAuthenticated: true,
          });
        } else {
          get().clearAuth();
        }
      } catch {
        // Keep current state on transient network error
      }
    },
  };
});
