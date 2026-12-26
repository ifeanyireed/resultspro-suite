import axios from 'axios';
import api, { getActiveTenantContext } from './api';
import { getStoredAccessToken } from './auth/clientSession';

const VOICE_API_BASE =
  process.env.NEXT_PUBLIC_VOICE_API || 'https://resultspro-service-voiceai.onrender.com/api/v1/voice';

const voiceClient = axios.create({
  baseURL: VOICE_API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

voiceClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = getStoredAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const { tenantId, tenantSlug, tenantDomain } = getActiveTenantContext();
    const resolvedTenant = tenantId || tenantSlug || 'default';
    config.headers['X-Tenant-ID'] = resolvedTenant;
    config.headers['x-tenant-id'] = resolvedTenant;
    if (tenantSlug) config.headers['X-Tenant-Slug'] = tenantSlug;
    if (tenantDomain) config.headers['X-Tenant-Domain'] = tenantDomain;

    const campusId = localStorage.getItem('scholars_selected_campus_id') || '';
    if (campusId && campusId !== 'all') {
      config.headers['X-Campus-ID'] = campusId;
    }
  }
  return config;
});

export interface VoiceAgent {
  id: string;
  tenant_id: string;
  campus_id?: string;
  product_line: string;
  template_type: string;
  name: string;
  voice_id: string;
  language: string;
  greeting: string;
  operating_hours_json: string;
  escalation_number: string;
  allowed_tools_json: string;
  is_active: boolean;
}

export interface VoiceKnowledgeDoc {
  id: string;
  title: string;
  source_type: string;
  content_body: string;
  embedding_status: string;
  created_at: string;
}

export interface VoiceCampaign {
  id: string;
  agent_id: string;
  campaign_type: string;
  status: string;
  max_budget_minutes: number;
  dispatched_count: number;
  skipped_count: number;
  created_at: string;
}

export interface VoiceCallSession {
  id: string;
  agent_id: string;
  channel: string;
  duration_sec: number;
  outcome: string;
  transcript_json: string;
  cost_kobo: number;
  parent_verified: boolean;
  created_at: string;
}

export async function fetchVoiceAgents(): Promise<{ agents: VoiceAgent[]; ofia_catalog: string[] }> {
  const res = await voiceClient.get('/agents');
  return {
    agents: Array.isArray(res.data?.agents) ? res.data.agents : [],
    ofia_catalog: Array.isArray(res.data?.ofia_catalog) ? res.data.ofia_catalog : [],
  };
}

export async function seedVoiceTemplates() {
  const res = await voiceClient.post('/agents/seed-templates');
  return res.data;
}

export async function saveVoiceAgent(agent: Partial<VoiceAgent> & { id?: string }) {
  if (agent.id) {
    const res = await voiceClient.put(`/agents/${agent.id}`, agent);
    return res.data;
  }
  const res = await voiceClient.post('/agents', agent);
  return res.data;
}

export async function fetchVoiceKnowledge(): Promise<VoiceKnowledgeDoc[]> {
  const res = await voiceClient.get('/knowledge');
  return Array.isArray(res.data?.docs) ? res.data.docs : [];
}

export async function createVoiceKnowledge(title: string, content_body: string, agent_id = '') {
  const res = await voiceClient.post('/knowledge', { title, content_body, agent_id });
  return res.data;
}

export async function syncCampusProKnowledge() {
  const res = await voiceClient.post('/knowledge/sync');
  return res.data;
}

export async function fetchVoiceCampaigns(): Promise<VoiceCampaign[]> {
  const res = await voiceClient.get('/campaigns');
  return Array.isArray(res.data?.campaigns) ? res.data.campaigns : [];
}

export async function createAndDispatchCampaign(payload: {
  agent_id: string;
  campaign_type: string;
  max_budget_minutes?: number;
  force_test?: boolean;
  candidates?: Array<{
    recipient_name: string;
    phone: string;
    invoice_id?: string;
    balance_due?: number;
    invoice_status?: string;
  }>;
}) {
  const created = await voiceClient.post('/campaigns', {
    agent_id: payload.agent_id,
    campaign_type: payload.campaign_type,
    max_budget_minutes: payload.max_budget_minutes || 100,
  });
  const campaignId = created.data?.campaign?.id;
  const dispatched = await voiceClient.post('/campaigns/dispatch', {
    campaign_id: campaignId,
    campaign_type: payload.campaign_type,
    force_test: payload.force_test ?? false,
    candidates: payload.candidates || [],
  });
  return dispatched.data;
}

export async function fetchVoiceSessions(): Promise<VoiceCallSession[]> {
  const res = await voiceClient.get('/sessions');
  return Array.isArray(res.data?.sessions) ? res.data.sessions : [];
}

export async function fetchVoiceAnalytics() {
  const res = await voiceClient.get('/analytics');
  return res.data;
}

export async function fetchVoicePhoneNumbers() {
  const res = await voiceClient.get('/phone-numbers');
  return Array.isArray(res.data?.numbers) ? res.data.numbers : [];
}

export async function registerVoicePhoneNumber(e164_number: string, inbound_agent_id: string) {
  const res = await voiceClient.post('/phone-numbers', { e164_number, inbound_agent_id });
  return res.data;
}

export async function fetchVoiceOptOuts() {
  const res = await voiceClient.get('/opt-outs');
  return Array.isArray(res.data?.opt_outs) ? res.data.opt_outs : [];
}

export async function registerVoiceOptOut(phone: string, reason = 'PARENT_PORTAL_PREFERENCE') {
  const res = await voiceClient.post('/opt-outs', { phone, channel: 'ALL', reason });
  return res.data;
}

export async function startVoiceSession(payload: {
  template_type?: string;
  agent_id?: string;
  channel: 'WEBRTC_ADMISSIONS' | 'PSTN_INBOUND' | 'PSTN_OUTBOUND';
  caller_phone?: string;
}) {
  const res = await voiceClient.post('/sessions/start', payload);
  return res.data;
}

export async function sendVoiceTurn(payload: {
  session_id: string;
  utterance: string;
  caller_phone?: string;
  parent_pin?: string;
  applicant?: {
    name?: string;
    target_grade?: string;
    parent_name?: string;
    parent_phone?: string;
  };
}) {
  const res = await voiceClient.post('/sessions/turn', payload);
  return res.data;
}

export async function endVoiceSession(session_id: string, duration_seconds: number, summary = '') {
  const res = await voiceClient.post('/sessions/end', {
    session_id,
    duration_seconds,
    summary,
  });
  return res.data;
}

export async function fetchVoiceWallet() {
  const { tenantId } = getActiveTenantContext();
  const res = await api.get('/v1/subscriptions/voice/wallet', {
    params: { tenant_id: tenantId || 'default' },
  });
  return res.data;
}

export async function topUpVoiceWallet(topup_minutes: number) {
  const { tenantId } = getActiveTenantContext();
  const res = await api.post('/v1/subscriptions/voice/topup', {
    tenant_id: tenantId || 'default',
    topup_minutes,
  });
  return res.data;
}

export interface VoicebipConfig {
  tenant_id?: string;
  voicebip_workspace_id: string;
  voicebip_agent_id: string;
  from_phone_number: string;
  voicebip_sip_endpoint: string;
  voicebip_api_key?: string;
  voicebip_api_secret?: string;
  has_api_key?: boolean;
  has_api_secret?: boolean;
}

export async function fetchVoicebipConfig(): Promise<VoicebipConfig | null> {
  const res = await voiceClient.get('/voicebip/config');
  return res.data?.config || null;
}

export async function saveVoicebipConfig(cfg: VoicebipConfig) {
  const res = await voiceClient.put('/voicebip/config', cfg);
  return res.data;
}

export async function triggerVoicebipOutboundCall(payload: {
  target_phone: string;
  recipient_name?: string;
  agent_id?: string;
  force_test?: boolean;
}) {
  const res = await voiceClient.post('/voicebip/outbound', payload);
  return res.data;
}

export default voiceClient;
