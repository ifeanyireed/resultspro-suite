export const ACCESS_COOKIE_NAME = 'rp_access_token';
export const REFRESH_COOKIE_NAME = 'rp_refresh_token';
export const LEGACY_TOKEN_COOKIES = ['token', 'accessToken', 'authToken'] as const;

export function getUsersApiBase(): string {
  return (
    process.env.NEXT_PUBLIC_USERS_API ||
    process.env.USERS_API_URL ||
    'https://resultspro-service-users.onrender.com'
  ).replace(/\/+$/, '');
}
