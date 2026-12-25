# Voice AI Platform: API Contracts, Neon DDL & Redis Keys

## 1. `service_users` Voice Billing & Entitlements

### Tables (`service_users`)
- `tenant_voice_wallets`:
  - `tenant_id` (PK), `plan_tier` (`VOICE_STARTER` | `VOICE_BUSINESS` | `VOICE_PROFESSIONAL` | `VOICE_ENTERPRISE` | `VOICE_EDUCATION` | `VOICE_LEARNING` | `VOICE_BUNDLE`)
  - `voice_education_enabled` (bool), `voice_learning_enabled` (bool), `setup_fee_paid` (bool)
  - `monthly_included_minutes` (int), `minutes_used` (int), `topup_minutes` (int), `hard_cap_enabled` (bool)
  - `cycle_start`, `cycle_end`, `updated_at`
- `voice_usage_ledger`:
  - `id` (PK), `tenant_id`, `campus_id`, `call_session_id`, `channel` (`PSTN_INBOUND` | `PSTN_OUTBOUND` | `WEBRTC_LEARNING` | `WEBRTC_ADMISSIONS`), `duration_seconds`, `billable_minutes`, `provider_cost_kobo`, `idempotency_key` (unique), `created_at`

### Endpoints (`service_users`)
- `GET /api/v1/subscriptions/voice/wallet?tenant_id=...`
- `GET /api/v1/subscriptions/voice/check?tenant_id=...&channel=pstn|webrtc&product=education|learning`
- `POST /api/v1/subscriptions/voice/consume` (`tenant_id`, `campus_id`, `call_session_id`, `channel`, `duration_seconds`, `provider_cost_kobo`, `idempotency_key`)
- `POST /api/v1/subscriptions/voice/topup` (`tenant_id`, `plan_tier`, `topup_minutes`, `voice_education_enabled`, `voice_learning_enabled`, `setup_fee_paid`)

---

## 2. `service_voiceai` Tables (Shared Neon Postgres)

- `voice_agents`: `id`, `tenant_id`, `campus_id`, `product_line` (`OFIA` | `SCHOLARS`), `template_type`, `name`, `voice_id`, `language`, `greeting`, `operating_hours_json`, `escalation_number`, `allowed_tools_json`, `is_active`, `created_at`, `updated_at`
- `voice_phone_numbers`: `id`, `tenant_id`, `campus_id`, `e164_number`, `provider`, `inbound_agent_id`, `status`, `created_at`
- `voice_knowledge_docs`: `id`, `tenant_id`, `campus_id`, `agent_id`, `source_type` (`UPLOAD` | `CAMPUSPRO_SYNC` | `NERDC_SYNC`), `title`, `content_body`, `content_checksum`, `embedding_status`, `created_at`
- `voice_campaigns`: `id`, `tenant_id`, `campus_id`, `agent_id`, `campaign_type` (`ADMISSIONS_FOLLOWUP` | `FEE_REMINDER` | `PARENT_EVENT`), `target_filter_json`, `schedule_at`, `quiet_hours_json`, `status`, `max_budget_minutes`, `dispatched_count`, `skipped_count`, `created_at`
- `voice_call_sessions`: `id`, `tenant_id`, `campus_id`, `agent_id`, `channel`, `caller_user_id`, `caller_role`, `caller_phone_hash`, `external_ref_id`, `duration_sec`, `outcome`, `summary_json`, `transcript_json`, `transcript_storage_key`, `cost_kobo`, `escalated_to`, `parent_verified`, `created_at`, `ended_at`
- `voice_opt_outs`: `id`, `tenant_id`, `phone_hash`, `channel`, `opted_out_at`, `reason`
- `voice_student_guardrails`: `id`, `tenant_id`, `student_id`, `parent_consent_granted`, `daily_minute_cap`, `minutes_used_today`, `last_reset_date`, `updated_at`
- `voice_provider_configs`: `tenant_id` (PK), `campus_id`, `voicebip_api_key`, `voicebip_api_secret`, `voicebip_workspace_id`, `voicebip_agent_id`, `from_phone_number`, `voicebip_sip_endpoint`, `updated_at`

---

## 3. `service_voiceai` Endpoints (`/api/v1/voice/*`)

- **Agents**: `GET|POST /api/v1/voice/agents`, `PUT|DELETE /api/v1/voice/agents/{id}`, `POST /api/v1/voice/agents/seed-templates`
- **Knowledge**: `GET|POST /api/v1/voice/knowledge`, `DELETE /api/v1/voice/knowledge/{id}`, `POST /api/v1/voice/knowledge/sync`
- **Campaigns**: `GET|POST /api/v1/voice/campaigns`, `POST /api/v1/voice/campaigns/dispatch`
- **Sessions & Analytics**: `POST /api/v1/voice/sessions/start`, `POST /api/v1/voice/sessions/turn`, `POST /api/v1/voice/sessions/end`, `GET /api/v1/voice/sessions`, `GET /api/v1/voice/analytics`
- **Telephony & Compliance**: `POST /api/v1/voice/telephony/inbound`, `GET|PUT /api/v1/voice/voicebip/config`, `POST /api/v1/voice/voicebip/outbound`, `POST /api/v1/voice/webhooks/voicebip`, `POST /api/v1/voice/tools/{toolName}`, `GET|POST /api/v1/voice/phone-numbers`, `GET|POST|DELETE /api/v1/voice/opt-outs`, `GET|PUT /api/v1/voice/guardrails`

---

## 4. Redis Key Namespace (`resultspro:{env}:voice:*`)

- `resultspro:{env}:voice:school_{tenant_id}:dial_cooldown:{phone_hash}` — `72h` TTL (max 1 automated fee reminder per parent per 72h).
- `resultspro:{env}:voice:school_{tenant_id}:quota_cache` — `60s` TTL (fail-closed fallback to `service_users`).
- `resultspro:{env}:voice:school_{tenant_id}:session:{session_id}` — `2h` TTL (active conversational state & turn history).
