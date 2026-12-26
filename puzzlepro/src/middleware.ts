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

  const isSchoolsRoute = pathname === '/schools' || pathname.startsWith('/schools/');
  const isFamiliesRoute = pathname === '/families' || pathname.startsWith('/families/');

  const token = extractTokenFromCookieGetter((name) => req.cookies.get(name));
  if (token) {
    const { valid, payload } = await verifyServiceUsersJwt(token);
    if (valid && payload?.sub) {
      const roles = (Array.isArray(payload.roles) ? payload.roles : [payload.role])
        .filter(Boolean)
        .map((r) => String(r).toLowerCase());

      const isAdmin = roles.some((r) =>
        ['platform-admin', 'superadmin', 'super-admin', 'admin'].includes(r)
      );
      const isParent = roles.some((r) => ['parent', 'family', 'guardian'].includes(r));
      const isSchoolStaff = roles.some((r) =>
        ['school', 'school_admin', 'teacher', 'coordinator', 'principal', 'proprietor'].includes(r)
      );

      if (isSchoolsRoute && !isAdmin && isParent && !isSchoolStaff) {
        return NextResponse.redirect(new URL('/families', req.url));
      }
      if (isFamiliesRoute && !isAdmin && isSchoolStaff && !isParent) {
        return NextResponse.redirect(new URL('/schools', req.url));
      }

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

  // Strictly prohibit unauthenticated users from visiting /schools or /families
  if (isSchoolsRoute || isFamiliesRoute) {
    return NextResponse.redirect(new URL('/controls', req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/controls/:path*', '/schools/:path*', '/families/:path*'],
};
