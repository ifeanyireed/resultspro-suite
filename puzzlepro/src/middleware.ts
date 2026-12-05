import { NextRequest, NextResponse } from 'next/server';
import {
  extractTokenFromCookieGetter,
  verifyServiceUsersJwt,
} from '@/lib/auth/jwt';

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith('/api/') || pathname.startsWith('/_next/') || pathname === '/favicon.ico') {
    return NextResponse.next();
  }

  const token = extractTokenFromCookieGetter((name) => req.cookies.get(name));
  if (token) {
    const { valid, payload } = await verifyServiceUsersJwt(token);
    if (valid && payload?.sub) {
      const requestHeaders = new Headers(req.headers);
      requestHeaders.set('x-user-id', payload.sub);
      if (Array.isArray(payload.roles)) {
        requestHeaders.set('x-user-roles', payload.roles.join(','));
      }
      if (payload.tenant_id) {
        requestHeaders.set('x-tenant-id', payload.tenant_id);
      }
      return NextResponse.next({ request: { headers: requestHeaders } });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/controls/:path*', '/schools/:path*', '/families/:path*'],
};
