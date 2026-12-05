import { NextRequest, NextResponse } from 'next/server';
import {
  extractTokenFromCookieGetter,
  REFRESH_COOKIE_NAME,
  verifyServiceUsersJwt,
} from '@/lib/auth/jwt';

const PROTECTED_PREFIXES = ['/dashboard', '/notes', '/quizzes', '/flashcards', '/exams', '/syllabus', '/support'];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith('/api/') || pathname.startsWith('/_next/') || pathname === '/favicon.ico') {
    return NextResponse.next();
  }

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  if (!isProtected) {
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

  if (req.cookies.get(REFRESH_COOKIE_NAME)?.value || process.env.NEXT_PUBLIC_ALLOW_DEMO_AUTH === 'true') {
    return NextResponse.next();
  }

  const loginUrl = new URL('/login', req.url);
  loginUrl.searchParams.set('redirect', pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/notes/:path*',
    '/quizzes/:path*',
    '/flashcards/:path*',
    '/exams/:path*',
    '/syllabus/:path*',
    '/support/:path*',
  ],
};
