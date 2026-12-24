import Cookies from 'js-cookie';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import {
  clearClientSession,
  getStoredAccessToken,
  getStoredRefreshToken,
  redirectToLogin,
  refreshFromServiceUsers,
} from './auth/clientSession';
import { getUsersApiBase } from './auth/jwt';

const getApiUrl = () => {
  return process.env.NEXT_PUBLIC_API_URL || '';
};

const API_URL = getApiUrl();

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add a request interceptor to include the auth token
api.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      const token = Cookies.get('token') || getStoredAccessToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Add a response interceptor to handle errors and refresh expired JWTs via service_users
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    // Global Safety Net for offline or blocked requests
    if (error.message === 'Network Error') {
      console.warn("Backend is unreachable! Potential connection drop, offline server, or aggressive adblocker.");
      if (typeof window !== 'undefined') {
        toast.error("Unable to connect to servers. Please check your connection or disable adblockers.", {
          id: "network-error", // prevents toast spam
          duration: 5000
        });
      }
    }

    const originalRequest = error.config;
    const hadAuth = Boolean(
      originalRequest?.headers?.Authorization ||
      getStoredAccessToken() ||
      getStoredRefreshToken()
    );
    if (
      error.response?.status === 401 &&
      typeof window !== 'undefined' &&
      originalRequest &&
      hadAuth &&
      !originalRequest._retry &&
      !String(originalRequest.url || '').includes('/auth/refresh') &&
      !String(originalRequest.url || '').includes('/auth/login')
    ) {
      originalRequest._retry = true;
      const refreshed = await refreshFromServiceUsers();
      if (refreshed?.access_token) {
        Cookies.set('token', refreshed.access_token, { expires: 1 / 24 });
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${refreshed.access_token}`;
        return api(originalRequest);
      }
      Cookies.remove('token');
      await clearClientSession();
      import('@/store/useAuthStore').then((module) => {
        module.useAuthStore.getState().clearAuth();
      });
      redirectToLogin();
    }
    return Promise.reject(error);
  }
);

export default api;

export const USERS_API = getUsersApiBase();
