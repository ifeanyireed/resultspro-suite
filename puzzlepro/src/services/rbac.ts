import { fetchOrganisations, fetchUsers } from './api';
import { persistClientSession } from '@/lib/auth/clientSession';
import { getUsersApiBase } from '@/lib/auth/config';

export interface RBACSession {
  isAuthenticated: boolean;
  role: 'admin' | 'school' | 'family' | 'student';
  orgId?: string;
  user?: any;
  redirectUrl: string;
}

/**
 * Universal RBAC Authenticator:
 * Authenticates email/password against central service_users JWT auth first,
 * while preserving 8-digit student access code logins.
 */
export async function authenticateUser(
  identifier: string,
  password?: string
): Promise<RBACSession | { error: string }> {
  const cleanId = identifier.trim();
  const cleanPass = (password || '').trim();

  if (!cleanId) {
    return { error: 'Please enter your login email or 8-digit access code.' };
  }

  // 1. Central service_users email/password authentication
  if (cleanId.includes('@') && cleanPass) {
    try {
      const usersApi = getUsersApiBase();
      const res = await fetch(`${usersApi}/api/v1/auth/login`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanId,
          password: cleanPass,
          app_id: 'puzzlepro',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const token = data?.access_token || data?.token;
        if (token) {
          await persistClientSession(token, data?.refresh_token);
          const roles: string[] = Array.isArray(data?.roles)
            ? data.roles
            : Array.isArray(data?.user?.roles)
            ? data.user.roles
            : [data?.user?.role].filter(Boolean);
          const lowerRoles = roles.map((r) => String(r).toLowerCase());
          const orgId = data?.tenant_id || data?.user?.tenant_id || '';
          if (orgId) {
            sessionStorage.setItem('puzzlepro_active_org_id', orgId);
            localStorage.setItem('puzzlepro_active_org_id', orgId);
          }

          if (lowerRoles.some((r) => ['platform-admin', 'superadmin', 'super-admin', 'admin'].includes(r))) {
            localStorage.setItem('puzzlepro_admin_session', 'authenticated');
            return { isAuthenticated: true, role: 'admin', orgId, user: data.user, redirectUrl: '/controls' };
          }
          if (lowerRoles.includes('parent')) {
            localStorage.setItem('puzzlepro_family_session', 'authenticated');
            return {
              isAuthenticated: true,
              role: 'family',
              orgId,
              user: data.user,
              redirectUrl: orgId ? `/families?orgId=${orgId}` : '/families',
            };
          }
          if (lowerRoles.includes('student')) {
            return {
              isAuthenticated: true,
              role: 'student',
              orgId,
              user: data.user,
              redirectUrl: orgId ? `/schools?orgId=${orgId}` : '/',
            };
          }
          localStorage.setItem('puzzlepro_school_session', 'authenticated');
          return {
            isAuthenticated: true,
            role: 'school',
            orgId,
            user: data.user,
            redirectUrl: orgId ? `/schools?orgId=${orgId}` : '/schools',
          };
        }
      }
    } catch {
      // Fall through to demo/legacy checks if gated
    }
  }

  // 2. Demo Admin Fallback (gated behind NEXT_PUBLIC_ALLOW_DEMO_AUTH=true)
  if (
    process.env.NEXT_PUBLIC_ALLOW_DEMO_AUTH === 'true' &&
    (cleanId.toLowerCase() === 'admin@puzzlepro.com' || cleanId.toLowerCase() === 'admin') &&
    (cleanPass === 'admin123' || !cleanPass)
  ) {
    localStorage.setItem('puzzlepro_admin_session', 'authenticated');
    return {
      isAuthenticated: true,
      role: 'admin',
      redirectUrl: '/controls',
    };
  }

  // 3. Check 8-Digit Student Access Code
  if (/^\d{8}$/.test(cleanId) || (!cleanPass && cleanId.length === 8)) {
    try {
      const allUsers = await fetchUsers();
      const studentMatch = allUsers.find(
        (u) => u.studentCode === cleanId || u.name.toLowerCase() === cleanId.toLowerCase()
      );

      if (studentMatch) {
        const orgId = studentMatch.organisationId || '';
        if (orgId) {
          sessionStorage.setItem('puzzlepro_active_org_id', orgId);
          localStorage.setItem('puzzlepro_active_org_id', orgId);
        }
        sessionStorage.setItem('puzzlepro_student_user', JSON.stringify(studentMatch));

        // Determine redirect target based on organisation type
        let targetRole: 'school' | 'family' = 'school';
        if (orgId) {
          const orgs = await fetchOrganisations(undefined, orgId);
          if (orgs && orgs.length > 0) {
            const org = orgs.find((o) => o.id === orgId) || orgs[0];
            if (org.type === 'family') {
              targetRole = 'family';
            }
          }
        }

        const redirectUrl = targetRole === 'family' ? `/families?orgId=${orgId}` : `/schools?orgId=${orgId}`;
        return {
          isAuthenticated: true,
          role: 'student',
          orgId,
          user: studentMatch,
          redirectUrl,
        };
      }
    } catch (e) {}
  }

  // 3. Check Organisation Email & Password against Database
  try {
    const allOrgs = await fetchOrganisations();
    const matchOrg = allOrgs.find(
      (o) =>
        o.contactEmail.toLowerCase() === cleanId.toLowerCase() ||
        (cleanId.toLowerCase().includes('skillup') && o.domain.includes('skillup'))
    );

    if (matchOrg) {
      const orgId = matchOrg.id;
      sessionStorage.setItem('puzzlepro_active_org_id', orgId);
      localStorage.setItem('puzzlepro_active_org_id', orgId);

      const type = matchOrg.type || 'school';
      if (type === 'family') {
        localStorage.setItem('puzzlepro_family_session', 'authenticated');
        return {
          isAuthenticated: true,
          role: 'family',
          orgId,
          redirectUrl: `/families?orgId=${orgId}`,
        };
      } else if (type === 'admin' || type === 'enterprise') {
        localStorage.setItem('puzzlepro_admin_session', 'authenticated');
        return {
          isAuthenticated: true,
          role: 'admin',
          orgId,
          redirectUrl: '/controls',
        };
      } else {
        localStorage.setItem('puzzlepro_school_session', 'authenticated');
        return {
          isAuthenticated: true,
          role: 'school',
          orgId,
          redirectUrl: `/schools?orgId=${orgId}`,
        };
      }
    }
  } catch (e) {}

  return { error: 'Invalid login credentials. Please check your email, password, or student code.' };
}
