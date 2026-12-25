'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  PhoneIcon,
  MicrophoneIcon,
  SparklesIcon,
  BookOpenIcon,
  MegaphoneIcon,
  PhoneArrowUpRightIcon,
  ClockIcon,
  BanknotesIcon,
  PlayIcon,
  PlusIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import {
  fetchVoiceAgents,
  seedVoiceTemplates,
  fetchVoiceKnowledge,
  createVoiceKnowledge,
  syncCampusProKnowledge,
  fetchVoiceCampaigns,
  createAndDispatchCampaign,
  fetchVoiceSessions,
  fetchVoiceAnalytics,
  fetchVoicePhoneNumbers,
  registerVoicePhoneNumber,
  fetchVoiceWallet,
  topUpVoiceWallet,
  fetchVoicebipConfig,
  saveVoicebipConfig,
  triggerVoicebipOutboundCall,
  startVoiceSession,
  sendVoiceTurn,
  endVoiceSession,
  type VoiceAgent,
  type VoiceKnowledgeDoc,
  type VoiceCampaign,
  type VoiceCallSession,
  type VoicebipConfig,
} from '@/lib/voiceApi';

type VoiceSubtab = 'agents' | 'knowledge' | 'campaigns' | 'numbers' | 'logs' | 'billing';

export default function VoiceAIManager({
  initialSubtab = 'agents',
  initialCampaignType = 'ADMISSIONS_FOLLOWUP',
}: {
  initialSubtab?: VoiceSubtab;
  initialCampaignType?: string;
}) {
  const [subtab, setSubtab] = useState<VoiceSubtab>(initialSubtab);
  const [agents, setAgents] = useState<VoiceAgent[]>([]);
  const [docs, setDocs] = useState<VoiceKnowledgeDoc[]>([]);
  const [campaigns, setCampaigns] = useState<VoiceCampaign[]>([]);
  const [sessions, setSessions] = useState<VoiceCallSession[]>([]);
  const [numbers, setNumbers] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [wallet, setWallet] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Knowledge form
  const [kbTitle, setKbTitle] = useState('');
  const [kbBody, setKbBody] = useState('');

  // Campaign form
  const [campType, setCampType] = useState(initialCampaignType);
  const [campAgentId, setCampAgentId] = useState('');
  const [campForceTest, setCampForceTest] = useState(true);

  // Phone number form
  const [newNumber, setNewNumber] = useState('+2348090001122');

  // Voicebip PSTN Config & Test Dialer
  const [vbConfig, setVbConfig] = useState<VoicebipConfig>({
    voicebip_workspace_id: '',
    voicebip_agent_id: '',
    from_phone_number: '',
    voicebip_sip_endpoint: 'sip.voicebip.com:5060',
    voicebip_api_key: '',
    voicebip_api_secret: '',
  });
  const [testDialPhone, setTestDialPhone] = useState('');

  // Live Call Simulator
  const [simOpen, setSimOpen] = useState(false);
  const [simAgent, setSimAgent] = useState<VoiceAgent | null>(null);
  const [simSessionId, setSimSessionId] = useState('');
  const [simTurns, setSimTurns] = useState<Array<{ speaker: string; text: string; tool_used?: string }>>([]);
  const [simInput, setSimInput] = useState('');
  const [simPin, setSimPin] = useState('');

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [agRes, kbRes, campRes, sessRes, numRes, anaRes, walRes, vbRes] = await Promise.all([
        fetchVoiceAgents().catch(() => ({ agents: [] })),
        fetchVoiceKnowledge().catch(() => []),
        fetchVoiceCampaigns().catch(() => []),
        fetchVoiceSessions().catch(() => []),
        fetchVoicePhoneNumbers().catch(() => []),
        fetchVoiceAnalytics().catch(() => null),
        fetchVoiceWallet().catch(() => null),
        fetchVoicebipConfig().catch(() => null),
      ]);
      if (vbRes) {
        setVbConfig((prev) => ({ ...prev, ...vbRes, voicebip_api_key: '', voicebip_api_secret: '' }));
      }
      setAgents(agRes.agents || []);
      if (!campAgentId && agRes.agents?.length) {
        setCampAgentId(agRes.agents[0].id);
      }
      setDocs(kbRes);
      setCampaigns(campRes);
      setSessions(sessRes);
      setNumbers(numRes);
      setAnalytics(anaRes);
      setWallet(walRes);
    } finally {
      setLoading(false);
    }
  }, [campAgentId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSeedTemplates = async () => {
    await seedVoiceTemplates();
    notify('Scholars Voice AI templates seeded');
    loadAll();
  };

  const handleAddKb = async () => {
    if (!kbTitle.trim() || !kbBody.trim()) return;
    await createVoiceKnowledge(kbTitle, kbBody);
    setKbTitle('');
    setKbBody('');
    notify('Knowledge document added');
    loadAll();
  };

  const handleSyncCampus = async () => {
    await syncCampusProKnowledge();
    notify('Synced live CampusPRO academic calendar & notices');
    loadAll();
  };

  const handleLaunchCampaign = async () => {
    try {
      const res = await createAndDispatchCampaign({
        agent_id: campAgentId || agents[0]?.id || '',
        campaign_type: campType,
        force_test: campForceTest,
        candidates:
          campType === 'FEE_REMINDER'
            ? []
            : [
                { recipient_name: 'Mrs. Adeyemi', phone: '+2348030001111' },
                { recipient_name: 'Mr. Okonkwo', phone: '+2348030002222' },
              ],
      });
      notify(`Dispatched ${res.dispatched_count || 0} calls (${res.skipped_count || 0} skipped by compliance/live-balance)`);
      loadAll();
    } catch (err: any) {
      notify(err?.response?.data?.error || 'Campaign dispatch blocked (check WAT quiet hours or quota)');
    }
  };

  const openSimulator = async (agent: VoiceAgent) => {
    setSimAgent(agent);
    setSimOpen(true);
    setSimTurns([]);
    try {
      const res = await startVoiceSession({
        agent_id: agent.id,
        template_type: agent.template_type,
        channel: 'PSTN_INBOUND',
        caller_phone: '+2348030001111',
      });
      setSimSessionId(res?.session?.id || '');
      setSimTurns([{ speaker: 'AI', text: res?.disclosure || agent.greeting }]);
    } catch {
      setSimTurns([{ speaker: 'AI', text: agent.greeting }]);
    }
  };

  const sendSimTurn = async () => {
    if (!simInput.trim() || !simSessionId) return;
    const text = simInput.trim();
    setSimInput('');
    setSimTurns((prev) => [...prev, { speaker: 'CALLER', text }]);
    const res = await sendVoiceTurn({
      session_id: simSessionId,
      utterance: text,
      caller_phone: '+2348030001111',
      parent_pin: simPin || undefined,
    });
    setSimTurns((prev) => [...prev, { speaker: 'AI', text: res?.reply || '', tool_used: res?.tool_used }]);
    setSimPin('');
  };

  const closeSimulator = async () => {
    if (simSessionId) {
      await endVoiceSession(simSessionId, 45, `Simulated call with ${simAgent?.name || 'Agent'}`).catch(() => {});
      loadAll();
    }
    setSimOpen(false);
    setSimSessionId('');
  };

  const subtabs: { id: VoiceSubtab; label: string; icon: any }[] = [
    { id: 'agents', label: 'Agents & Templates', icon: SparklesIcon },
    { id: 'knowledge', label: 'Knowledge Base', icon: BookOpenIcon },
    { id: 'campaigns', label: 'Outbound Campaigns', icon: MegaphoneIcon },
    { id: 'numbers', label: 'Phone Numbers', icon: PhoneIcon },
    { id: 'logs', label: 'Call Logs & Outcomes', icon: ClockIcon },
    { id: 'billing', label: 'Minutes & Billing', icon: BanknotesIcon },
  ];

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircleIcon className="w-4 h-4 shrink-0" />
          {toastMsg}
        </div>
      )}

      {/* Header */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-gray-900">Scholars Voice AI — School Assistants</h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#146ef5]">
              NDPC & WAT Compliant
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Configure AI Admissions, Parent Engagement, Fees & Receivables, and Internal Staff Voice Assistants connected to live CampusPRO data.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleSeedTemplates}
            className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold cursor-pointer"
          >
            Seed School Templates
          </button>
          <button
            onClick={loadAll}
            className="p-2 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-600 cursor-pointer"
            title="Refresh"
          >
            <ArrowPathIcon className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Subtab Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {subtabs.map((t) => {
          const Icon = t.icon;
          const active = subtab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubtab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                active ? 'bg-[#146ef5] text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 1. Agents & Templates */}
      {subtab === 'agents' && (
        <div className="grid md:grid-cols-2 gap-4">
          {agents.map((ag) => (
            <div key={ag.id} className="bg-white rounded-2xl border border-gray-200 p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#146ef5]">
                    {ag.template_type}
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                    {ag.language} • {ag.is_active ? 'Active' : 'Paused'}
                  </span>
                </div>
                <h3 className="text-base font-bold text-gray-900 mt-1">{ag.name}</h3>
                <p className="text-xs text-gray-500 mt-2 italic">“{ag.greeting}”</p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                <span className="text-[11px] text-gray-400">Escalation: {ag.escalation_number || 'In-app'}</span>
                <button
                  onClick={() => openSimulator(ag)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#146ef5] text-white text-xs font-semibold hover:bg-[#105bd1] cursor-pointer"
                >
                  <PlayIcon className="w-3.5 h-3.5" /> Live Call Demo
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 2. Knowledge Base */}
      {subtab === 'knowledge' && (
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
            <h3 className="font-bold text-gray-900 text-sm">Add School Knowledge Document</h3>
            <input
              type="text"
              value={kbTitle}
              onChange={(e) => setKbTitle(e.target.value)}
              placeholder="Document title (e.g. 2026/2027 Fee Schedule)"
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-gray-200"
            />
            <textarea
              rows={5}
              value={kbBody}
              onChange={(e) => setKbBody(e.target.value)}
              placeholder="Paste approved FAQs, admission steps, or school policies..."
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-gray-200"
            />
            <div className="flex gap-2">
              <button
                onClick={handleAddKb}
                className="flex-1 px-4 py-2 rounded-xl bg-[#146ef5] text-white text-xs font-semibold cursor-pointer"
              >
                Save Document
              </button>
              <button
                onClick={handleSyncCampus}
                className="px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold cursor-pointer"
              >
                Sync CampusPRO
              </button>
            </div>
          </div>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
            <h3 className="font-bold text-gray-900 text-sm">Indexed Knowledge Sources ({docs.length})</h3>
            {docs.length === 0 ? (
              <p className="text-xs text-gray-400 py-8 text-center">
                No documents indexed yet. Click &ldquo;Sync CampusPRO&rdquo; to pull your live calendar and notices.
              </p>
            ) : (
              <div className="divide-y divide-gray-100">
                {docs.map((d) => (
                  <div key={d.id} className="py-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-gray-900">{d.title}</p>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-[#146ef5]">
                        {d.source_type}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1 line-clamp-2">{d.content_body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Outbound Campaigns */}
      {subtab === 'campaigns' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
            <h3 className="font-bold text-gray-900 text-sm">Launch Outbound Voice Campaign</h3>
            <div className="grid sm:grid-cols-3 gap-3">
              <select
                value={campType}
                onChange={(e) => setCampType(e.target.value)}
                className="px-3.5 py-2 text-xs rounded-xl border border-gray-200"
              >
                <option value="ADMISSIONS_FOLLOWUP">Admissions Follow-up</option>
                <option value="FEE_REMINDER">Live-Balance Fee Reminder</option>
                <option value="PARENT_EVENT">PTA / Resumption Broadcast</option>
              </select>
              <select
                value={campAgentId}
                onChange={(e) => setCampAgentId(e.target.value)}
                className="px-3.5 py-2 text-xs rounded-xl border border-gray-200"
              >
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
              <label className="flex items-center gap-2 text-xs text-gray-600 px-3">
                <input
                  type="checkbox"
                  checked={campForceTest}
                  onChange={(e) => setCampForceTest(e.target.checked)}
                />
                Sandbox bypass WAT quiet-hours (08:00–19:00)
              </label>
            </div>
            <button
              onClick={handleLaunchCampaign}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#146ef5] text-white text-xs font-semibold cursor-pointer"
            >
              <PhoneArrowUpRightIcon className="w-4 h-4" /> Dispatch Campaign
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-5">
            <h3 className="font-bold text-gray-900 text-sm mb-3">Campaign History ({campaigns.length})</h3>
            <div className="divide-y divide-gray-100">
              {campaigns.map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-gray-800">{c.campaign_type}</span>
                  <span className="text-gray-500">
                    Dispatched: <strong>{c.dispatched_count}</strong> • Skipped: <strong>{c.skipped_count}</strong> • {c.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. Phone Numbers & Voicebip Telephony */}
      {subtab === 'numbers' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-gray-900 text-sm">Voicebip PSTN Telephony Integration</h3>
                <p className="text-xs text-gray-500">Connect your school&apos;s Voicebip workspace for Nigerian inbound &amp; outbound calls.</p>
              </div>
              <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${vbConfig.has_api_key ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                {vbConfig.has_api_key ? 'Credentials Configured' : 'Sandbox Mode'}
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={vbConfig.voicebip_workspace_id}
                onChange={(e) => setVbConfig({ ...vbConfig, voicebip_workspace_id: e.target.value })}
                placeholder="Voicebip Workspace ID"
                className="px-3.5 py-2 text-xs rounded-xl border border-gray-200"
              />
              <input
                type="text"
                value={vbConfig.voicebip_agent_id}
                onChange={(e) => setVbConfig({ ...vbConfig, voicebip_agent_id: e.target.value })}
                placeholder="Default Voicebip Agent ID"
                className="px-3.5 py-2 text-xs rounded-xl border border-gray-200"
              />
              <input
                type="text"
                value={vbConfig.from_phone_number}
                onChange={(e) => setVbConfig({ ...vbConfig, from_phone_number: e.target.value })}
                placeholder="Outbound Caller ID (+234...)"
                className="px-3.5 py-2 text-xs rounded-xl border border-gray-200"
              />
              <input
                type="text"
                value={vbConfig.voicebip_sip_endpoint}
                onChange={(e) => setVbConfig({ ...vbConfig, voicebip_sip_endpoint: e.target.value })}
                placeholder="sip.voicebip.com:5060"
                className="px-3.5 py-2 text-xs rounded-xl border border-gray-200"
              />
              <input
                type="password"
                value={vbConfig.voicebip_api_key || ''}
                onChange={(e) => setVbConfig({ ...vbConfig, voicebip_api_key: e.target.value })}
                placeholder={vbConfig.has_api_key ? 'API Key saved (leave blank to keep)' : 'Voicebip API Key'}
                className="px-3.5 py-2 text-xs rounded-xl border border-gray-200"
              />
              <input
                type="password"
                value={vbConfig.voicebip_api_secret || ''}
                onChange={(e) => setVbConfig({ ...vbConfig, voicebip_api_secret: e.target.value })}
                placeholder={vbConfig.has_api_secret ? 'API Secret saved (leave blank to keep)' : 'Voicebip API Secret'}
                className="px-3.5 py-2 text-xs rounded-xl border border-gray-200"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-[11px] text-gray-500">
                Webhook: <code className="bg-gray-100 px-1.5 py-0.5 rounded">/api/v1/voice/webhooks/voicebip</code> • Tools: <code className="bg-gray-100 px-1.5 py-0.5 rounded">/api/v1/voice/tools/{'{toolName}'}</code>
              </div>
              <button
                onClick={async () => {
                  await saveVoicebipConfig(vbConfig);
                  notify('Voicebip configuration saved');
                  loadAll();
                }}
                className="px-4 py-2 rounded-xl bg-[#146ef5] text-white text-xs font-semibold cursor-pointer"
              >
                Save Voicebip Settings
              </button>
            </div>

            <div className="pt-3 border-t border-gray-100 flex flex-wrap gap-2 items-center">
              <input
                type="text"
                value={testDialPhone}
                onChange={(e) => setTestDialPhone(e.target.value)}
                placeholder="Test dial Nigerian number (e.g. 0803...)"
                className="px-3.5 py-2 text-xs rounded-xl border border-gray-200 flex-1 min-w-[220px]"
              />
              <button
                onClick={async () => {
                  if (!testDialPhone.trim()) return;
                  try {
                    const res = await triggerVoicebipOutboundCall({ target_phone: testDialPhone, force_test: true });
                    notify(`Voicebip call queued (${res?.call?.call_id || 'OK'})`);
                    loadAll();
                  } catch (err: any) {
                    notify(err?.response?.data?.error || 'Failed to place Voicebip test call');
                  }
                }}
                className="px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-semibold cursor-pointer"
              >
                Place Test Voicebip Call
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
            <h3 className="font-bold text-gray-900 text-sm">Nigerian Virtual Numbers &amp; SIP Routing</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newNumber}
                onChange={(e) => setNewNumber(e.target.value)}
                className="px-3.5 py-2 text-xs rounded-xl border border-gray-200"
                placeholder="+234809..."
              />
              <button
                onClick={async () => {
                  await registerVoicePhoneNumber(newNumber, agents[0]?.id || '');
                  notify('Virtual number registered');
                  loadAll();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#146ef5] text-white text-xs font-semibold cursor-pointer"
              >
                <PlusIcon className="w-4 h-4" /> Assign Number
              </button>
            </div>
            <div className="divide-y divide-gray-100">
              {numbers.map((n: any) => (
                <div key={n.id} className="py-2.5 flex items-center justify-between text-xs">
                  <span className="font-bold text-gray-900">{n.e164_number}</span>
                  <span className="text-gray-500">{n.provider} • {n.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. Call Logs */}
      {subtab === 'logs' && (
        <div className="bg-white rounded-2xl border border-gray-200 p-5">
          <h3 className="font-bold text-gray-900 text-sm mb-3">Recent Call Sessions ({sessions.length})</h3>
          <div className="divide-y divide-gray-100">
            {sessions.map((s) => (
              <div key={s.id} className="py-3 flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold text-gray-900">{s.channel} • {s.outcome}</p>
                  <p className="text-gray-500">{s.duration_sec}s • Verified Parent: {s.parent_verified ? 'Yes' : 'No'}</p>
                </div>
                <span className="font-bold text-gray-700">₦{((s.cost_kobo || 0) / 100).toFixed(2)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. Minutes & Billing */}
      {subtab === 'billing' && (
        <div className="grid md:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-gray-200 p-5">
            <p className="text-xs text-gray-500">Remaining Voice Minutes</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{wallet?.remaining_minutes ?? 120} mins</p>
            <button
              onClick={async () => {
                await topUpVoiceWallet(100);
                notify('Added 100 top-up minutes');
                loadAll();
              }}
              className="mt-4 px-4 py-2 rounded-xl bg-[#146ef5] text-white text-xs font-semibold cursor-pointer"
            >
              +100 Top-up Minutes
            </button>
          </div>
          <div className="bg-white rounded-2xl border border-gray-200 p-5">
            <p className="text-xs text-gray-500">Total Calls Logged</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{analytics?.total_calls ?? sessions.length}</p>
          </div>
          <div className="bg-white rounded-2xl border border-gray-200 p-5">
            <p className="text-xs text-gray-500">Avg Cost / Connected Minute</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">
              ₦{Number(analytics?.cost_per_minute_ngn || 0).toFixed(2)}
            </p>
          </div>
        </div>
      )}

      {/* Live Call Simulator Modal */}
      {simOpen && simAgent && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="px-5 py-4 bg-[#0D1060] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MicrophoneIcon className="w-5 h-5 text-blue-300" />
                <div>
                  <p className="text-sm font-bold">Live Demo: {simAgent.name}</p>
                  <p className="text-[11px] text-blue-200">Interactive Voice AI Sandbox</p>
                </div>
              </div>
              <button onClick={closeSimulator} className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer">
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 h-72 overflow-y-auto space-y-2.5 bg-gray-50">
              {simTurns.map((t, i) => (
                <div key={i} className={`flex ${t.speaker === 'CALLER' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs ${t.speaker === 'CALLER' ? 'bg-[#146ef5] text-white' : 'bg-white border border-gray-200 text-gray-800'}`}>
                    <p>{t.text}</p>
                    {t.tool_used && <span className="block mt-1 text-[10px] opacity-60">{t.tool_used}</span>}
                  </div>
                </div>
              ))}
            </div>
            <div className="p-4 border-t border-gray-100 space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={simPin}
                  onChange={(e) => setSimPin(e.target.value)}
                  placeholder="Optional 4-digit Parent PIN"
                  className="w-40 px-3 py-2 text-xs rounded-xl border border-gray-200"
                />
                <input
                  type="text"
                  value={simInput}
                  onChange={(e) => setSimInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendSimTurn()}
                  placeholder="Simulate caller speech (e.g. I want to enrol my child)..."
                  className="flex-1 px-3 py-2 text-xs rounded-xl border border-gray-200"
                />
                <button
                  onClick={sendSimTurn}
                  className="px-4 py-2 rounded-xl bg-[#146ef5] text-white text-xs font-semibold cursor-pointer"
                >
                  Send
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
