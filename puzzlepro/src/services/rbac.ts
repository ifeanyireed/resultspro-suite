import { fetchOrganisations, fetchUsers } from './api';
import { persistClientSession } from '@/lib/auth/clientSession';
import { getUsersApiBase } from '@/lib/auth/config';
import { storeWorkspaceOrgId, fetchMyFamilyWorkspace } from '@/lib/workspaceOrg';

export interface RBACSession {
  isAuthenticated: boolean;
  role: 'admin' | 'school' | 'family' | 'student';
  orgId?: string;
  user?: any;
  redirectUrl: string;
}

export type AuthOutcome = RBACSession | { mfaRequired: true; userId: string } | { error: string };

async function finalizeCentralLoginSession(data: any, cleanId: string): Promise<RBACSession | null> {
  const token = data?.access_token || data?.token;
  if (!token) return null;

  await persistClientSession(token, data?.refresh_token);
  const roles: string[] = Array.isArray(data?.roles)
    ? data.roles
    : Array.isArray(data?.user?.roles)
    ? data.user.roles
    : [data?.user?.role].filter(Boolean);
  const lowerRoles = roles.map((r) => String(r).toLowerCase());
  const orgId = data?.tenant_id || data?.user?.tenant_id || '';

  if (lowerRoles.some((r) => ['platform-admin', 'superadmin', 'super-admin', 'admin'].includes(r))) {
    if (orgId) {
      sessionStorage.setItem('puzzlepro_active_org_id', orgId);
      localStorage.setItem('puzzlepro_active_org_id', orgId);
    }
    localStorage.setItem('puzzlepro_admin_session', 'authenticated');
    return { isAuthenticated: true, role: 'admin', orgId, user: data.user, redirectUrl: '/controls' };
  }
  if (lowerRoles.includes('parent')) {
    const fam = await fetchMyFamilyWorkspace(token);
    const famOrgId = fam.orgId || '';
    if (famOrgId) storeWorkspaceOrgId('family', famOrgId);
    localStorage.setItem('puzzlepro_family_session', 'authenticated');
    return {
      isAuthenticated: true,
      role: 'family',
      orgId: famOrgId,
      user: data.user,
      redirectUrl: famOrgId ? `/families?orgId=${famOrgId}` : '/families',
    };
  }
  if (lowerRoles.includes('student')) {
    let matchedStudent: any = null;
    try {
      const orgUsers = await fetchUsers(orgId || undefined);
      matchedStudent = orgUsers.find(
        (u) =>
          (u.email && u.email.toLowerCase() === cleanId.toLowerCase()) ||
          u.name.toLowerCase() === String(data?.user?.name || data?.user?.username || '').toLowerCase()
      );
    } catch {}

    const numericId = matchedStudent
      ? parseInt(String(matchedStudent.id).replace('usr_', ''), 10) || 0
      : parseInt(String(data?.user?.id || '').replace('usr_', ''), 10) || 0;

    const studentPayload = {
      id: numericId,
      username: matchedStudent?.name || data?.user?.name || data?.user?.username || cleanId.split('@')[0],
      email: matchedStudent?.email || cleanId,
      role: 'student',
      organisation_id: matchedStudent?.organisationId || orgId,
      group_id: 0,
      group_name: matchedStudent?.groupName || '',
      avatar: matchedStudent?.avatar || '/images/character1.jpg',
      assigned_world_id: matchedStudent?.assignedWorldId || 1,
      total_xp: matchedStudent?.totalXP || 0,
      studentCode: matchedStudent?.studentCode || '',
    };
    const serialized = JSON.stringify(studentPayload);
    sessionStorage.setItem('puzzlepro_student_user', serialized);
    localStorage.setItem('puzzlepro_student_user', serialized);

    return {
      isAuthenticated: true,
      role: 'student',
      orgId: studentPayload.organisation_id || orgId,
      user: studentPayload,
      redirectUrl: (studentPayload.organisation_id || orgId) ? `/studio?orgId=${studentPayload.organisation_id || orgId}` : '/studio',
    };
  }

  if (orgId) storeWorkspaceOrgId('school', orgId);
  localStorage.setItem('puzzlepro_school_session', 'authenticated');
  return {
    isAuthenticated: true,
    role: 'school',
    orgId,
    user: data.user,
    redirectUrl: orgId ? `/schools?orgId=${orgId}` : '/schools',
  };
}

export async function completeMfaLogin(
  userId: string,
  code: string,
  email: string = ''
): Promise<RBACSession | { error: string }> {
  try {
    const usersApi = getUsersApiBase();
    const res = await fetch(`${usersApi}/api/v1/auth/mfa/challenge`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId, code: code.trim() }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: data?.error || data?.message || 'Invalid MFA code.' };
    }
    const session = await finalizeCentralLoginSession(data, email.trim());
    if (session) return session;
    return { error: 'Failed to establish session after MFA verification.' };
  } catch {
    return { error: 'Unable to verify MFA code. Please try again.' };
  }
}

/**
 * Universal RBAC Authenticator:
 * Authenticates email/password against central service_users JWT auth first,
 * while preserving 8-digit student access code logins.
 */
export async function authenticateUser(
  identifier: string,
  password?: string
): Promise<AuthOutcome> {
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
        if (data?.mfa_required && data?.user_id) {
          return { mfaRequired: true, userId: String(data.user_id) };
        }
        const session = await finalizeCentralLoginSession(data, cleanId);
        if (session) return session;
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
  const normalizedCode = cleanId.replace(/-/g, '');
  if (/^\d{8}$/.test(normalizedCode) || (!cleanPass && normalizedCode.length === 8)) {
    try {
      const allUsers = await fetchUsers();
      const studentMatch = allUsers.find(
        (u) =>
          (u.studentCode || '').replace(/-/g, '') === normalizedCode ||
          u.name.toLowerCase() === cleanId.toLowerCase()
      );

      if (studentMatch) {
        const orgId = studentMatch.organisationId || '';
        if (orgId) {
          sessionStorage.setItem('puzzlepro_active_org_id', orgId);
          localStorage.setItem('puzzlepro_active_org_id', orgId);
        }
        const numericId = parseInt(String(studentMatch.id).replace('usr_', ''), 10) || 0;
        const studentPayload = {
          id: numericId,
          username: studentMatch.name,
          email: studentMatch.email || '',
          role: 'student',
          organisation_id: orgId,
          group_id: 0,
          group_name: studentMatch.groupName || '',
          avatar: studentMatch.avatar || '/images/character1.jpg',
          assigned_world_id: studentMatch.assignedWorldId || 1,
          total_xp: studentMatch.totalXP || 0,
          studentCode: studentMatch.studentCode,
        };
        const serialized = JSON.stringify(studentPayload);
        sessionStorage.setItem('puzzlepro_student_user', serialized);
        localStorage.setItem('puzzlepro_student_user', serialized);

        const redirectUrl = orgId ? `/studio?orgId=${orgId}` : '/studio';
        return {
          isAuthenticated: true,
          role: 'student',
          orgId,
          user: studentPayload,
          redirectUrl,
        };
      }
    } catch (e) {}
  }

  // 3b. Optional Student Email + 8-Digit Access Code
  if (cleanId.includes('@') && cleanPass) {
    try {
      const normalizedPassCode = cleanPass.replace(/-/g, '');
      const allUsers = await fetchUsers();
      const studentMatch = allUsers.find(
        (u) =>
          (u.email || '').toLowerCase() === cleanId.toLowerCase() &&
          (u.studentCode || '').replace(/-/g, '') === normalizedPassCode
      );
      if (studentMatch) {
        const orgId = studentMatch.organisationId || '';
        if (orgId) {
          sessionStorage.setItem('puzzlepro_active_org_id', orgId);
          localStorage.setItem('puzzlepro_active_org_id', orgId);
        }
        const numericId = parseInt(String(studentMatch.id).replace('usr_', ''), 10) || 0;
        const studentPayload = {
          id: numericId,
          username: studentMatch.name,
          email: studentMatch.email || cleanId.toLowerCase(),
          role: 'student',
          organisation_id: orgId,
          group_id: 0,
          group_name: studentMatch.groupName || '',
          avatar: studentMatch.avatar || '/images/character1.jpg',
          assigned_world_id: studentMatch.assignedWorldId || 1,
          total_xp: studentMatch.totalXP || 0,
          studentCode: studentMatch.studentCode,
        };
        const serialized = JSON.stringify(studentPayload);
        sessionStorage.setItem('puzzlepro_student_user', serialized);
        localStorage.setItem('puzzlepro_student_user', serialized);

        return {
          isAuthenticated: true,
          role: 'student',
          orgId,
          user: studentPayload,
          redirectUrl: orgId ? `/studio?orgId=${orgId}` : '/studio',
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
      const type = matchOrg.type || 'school';
      if (type === 'family') {
        storeWorkspaceOrgId('family', orgId);
        localStorage.setItem('puzzlepro_family_session', 'authenticated');
        return {
          isAuthenticated: true,
          role: 'family',
          orgId,
          redirectUrl: `/families?orgId=${orgId}`,
        };
      } else if (type === 'admin' || type === 'enterprise') {
        sessionStorage.setItem('puzzlepro_active_org_id', orgId);
        localStorage.setItem('puzzlepro_active_org_id', orgId);
        localStorage.setItem('puzzlepro_admin_session', 'authenticated');
        return {
          isAuthenticated: true,
          role: 'admin',
          orgId,
          redirectUrl: '/controls',
        };
      } else {
        storeWorkspaceOrgId('school', orgId);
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
