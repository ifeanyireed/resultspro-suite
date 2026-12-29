import { Organisation } from '@/app/controls/page';
import { fetchOrganisations } from '@/services/api';
import { getStoredAccessToken } from '@/lib/auth/clientSession';

const PLAYER_SERVICE_URL = (
  process.env.NEXT_PUBLIC_PLAYER_SERVICE_URL ||
  process.env.NEXT_PUBLIC_USERS_API ||
  'https://resultspro-service-users.onrender.com'
).replace(/\/+$/, '');

export type WorkspaceMode = 'school' | 'family';

const MODE_ORG_KEY: Record<WorkspaceMode, string> = {
  school: 'puzzlepro_school_org_id',
  family: 'puzzlepro_family_org_id',
};

export function storeWorkspaceOrgId(mode: WorkspaceMode, orgId: string): void {
  if (typeof window === 'undefined' || !orgId) return;
  localStorage.setItem(MODE_ORG_KEY[mode], orgId);
  localStorage.setItem('puzzlepro_active_org_id', orgId);
  sessionStorage.setItem('puzzlepro_active_org_id', orgId);
}

export function clearWorkspaceOrgIds(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('puzzlepro_active_org_id');
  localStorage.removeItem('puzzlepro_school_org_id');
  localStorage.removeItem('puzzlepro_family_org_id');
  sessionStorage.removeItem('puzzlepro_active_org_id');
}

export function getCandidateWorkspaceOrgId(mode: WorkspaceMode): string {
  if (typeof window === 'undefined') return '';
  const urlOrg = new URLSearchParams(window.location.search).get('orgId');
  if (urlOrg) return urlOrg;

  const modeOrg = localStorage.getItem(MODE_ORG_KEY[mode]);
  if (modeOrg) return modeOrg;

  const sessionKey = mode === 'family' ? 'puzzlepro_family_session' : 'puzzlepro_school_session';
  try {
    const raw = localStorage.getItem(sessionKey);
    if (raw && raw.startsWith('{')) {
      const parsed = JSON.parse(raw);
      const id = parsed?.orgId || parsed?.organisationId || parsed?.id || '';
      if (id) return id;
    }
  } catch {}

  return localStorage.getItem('puzzlepro_active_org_id') || '';
}

function matchesWorkspaceMode(org: Organisation | null | undefined, mode: WorkspaceMode): boolean {
  if (!org) return false;
  const orgType = String(org.type || 'school').trim().toLowerCase();
  return orgType === mode;
}

export async function fetchMyFamilyWorkspace(
  tokenOverride?: string
): Promise<{ orgId: string; organisation: Organisation | null }> {
  if (typeof window === 'undefined' && !tokenOverride) {
    return { orgId: '', organisation: null };
  }
  const token = tokenOverride || getStoredAccessToken();
  if (!token) return { orgId: '', organisation: null };

  try {
    const res = await fetch(`${PLAYER_SERVICE_URL}/api/v1/player/my-family-workspace`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return { orgId: '', organisation: null };
    const data = await res.json();
    if (data?.success && data?.organisation) {
      const o = data.organisation;
      const org: Organisation = {
        ...o,
        contactEmail: o.contactEmail || o.contact_email || '',
        contactPhone: o.contactPhone || o.contact_phone || '',
        googleAdsEnabled:
          o.googleAdsEnabled !== undefined
            ? o.googleAdsEnabled
            : o.google_ads_enabled !== undefined
            ? o.google_ads_enabled
            : true,
        logoUrl: o.logoUrl || o.logo_url || '/logo.png',
      };
      return { orgId: org.id, organisation: org };
    }
  } catch {}
  return { orgId: '', organisation: null };
}

/**
 * Resolves the active organisation strictly for `mode` ('school' vs 'family'),
 * preventing a school orgId in shared localStorage from leaking onto /families (and vice versa).
 */
export async function resolveStrictWorkspaceOrg(
  mode: WorkspaceMode
): Promise<{ orgId: string; organisation: Organisation | null }> {
  const candidateId = getCandidateWorkspaceOrgId(mode);

  if (candidateId) {
    const orgs = await fetchOrganisations(undefined, candidateId);
    const matched = orgs?.find((o) => o.id === candidateId) || orgs?.[0];
    if (matchesWorkspaceMode(matched, mode)) {
      if (typeof window !== 'undefined') {
        localStorage.setItem(MODE_ORG_KEY[mode], matched.id);
      }
      return { orgId: matched.id, organisation: matched };
    }
  }

  // For authenticated parents on /families, auto-resolve their dedicated fam_<parentId> workspace
  if (mode === 'family') {
    const fam = await fetchMyFamilyWorkspace();
    if (fam.orgId && fam.organisation) {
      storeWorkspaceOrgId('family', fam.orgId);
      return fam;
    }
  }

  // Fallback: query only organisations matching the requested mode (admin sessions)
  const typedOrgs = (await fetchOrganisations(mode)).filter((o) => matchesWorkspaceMode(o, mode));
  if (typedOrgs.length > 0 && typeof window !== 'undefined') {
    const isAdmin = localStorage.getItem('puzzlepro_admin_session') === 'authenticated';
    if (isAdmin) {
      localStorage.setItem(MODE_ORG_KEY[mode], typedOrgs[0].id);
      return { orgId: typedOrgs[0].id, organisation: typedOrgs[0] };
    }
  }

  return { orgId: '', organisation: null };
}
