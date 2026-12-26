---
name: voice-ai-platform
description: >-
  Shared Voice AI platform architecture (Ofia Voice / Scholars Voice) across resultspro-suite.
  Use when designing, building, or auditing service_voiceai, service_users voice minute wallets
  and entitlements (voice_education, voice_learning), WebRTC vs. Nigerian PSTN/SIP transport,
  multi-tenant and multi-campus isolation, NDPC/NCC compliance, or Redis rate limiting.
---

# Voice AI Platform (`service_voiceai`)

## Core Architecture & Positioning

- **Product Positioning**: Never position Voice AI as a generic chatbot. Market and build it as an **AI Employee** (Ofia) or **AI School Assistant** (Scholars) backed by one shared platform (`service_voiceai`) with industry-specific templates, knowledge bases, workflows, and pricing.
- **Shared Engine, Separate Tenants**: `service_voiceai` is a standalone Go microservice (`:8085` locally; Render dev deployment `https://resultspro-service-voiceai.onrender.com`) backed by the shared **Neon Serverless PostgreSQL** (`voice_*` tables) and **Upstash Redis** (`resultspro:{env}:voice:*`). Live Voicebip callbacks: `https://resultspro-service-voiceai.onrender.com/api/v1/voice/webhooks/voicebip` and `https://resultspro-service-voiceai.onrender.com/api/v1/voice/tools/{toolName}`.
- **Source-of-Truth Boundaries**:
  - `service_users`: Owns `tenant_voice_wallets`, `voice_usage_ledger`, `enabled_modules` (`voice_education`, `voice_learning`), and Termii SMS OTP.
  - `service_voiceai`: Owns `voice_agents`, `voice_phone_numbers`, `voice_knowledge_docs`, `voice_campaigns`, `voice_call_sessions`, `voice_opt_outs`, `voice_student_guardrails`.
  - Downstream ERPs (`service_campuspro`, `service_classroompro`, Ofia APIs): Retain exclusive ownership of institutional, academic, and billing records. `service_voiceai` interacts via explicit tool calls—never cross-DB joins.

## Transport Split (Nigerian Unit Economics)

1. **WebRTC (In-App Browser & Flutter)**: Default for **ClassroomPRO Learning Support** and public **Web Admissions Widgets**. Zero PSTN telco termination cost per minute; enables live visual sync.
2. **Nigerian PSTN / SIP Trunk (Voicebip)**: Used for **CampusPRO School Operations** (inbound school hotlines, outbound fee reminders, event broadcasts) and Ofia enterprise receptionists via `https://api.voicebip.com/v1/calls` (`sip.voicebip.com:5060`), paired with **Google Gemini** (`GEMINI_MODEL`, default `gemini-2.5-flash`) for conversational turns & transcript extraction with deterministic fallback.
3. **Fail-Closed Metering**: Before starting any PSTN call or WebRTC session, `service_voiceai` calls `GET /api/v1/subscriptions/voice/check` on `service_users`. On completion, it posts idempotent usage to `POST /api/v1/subscriptions/voice/consume`.

## Non-Negotiable Guardrails

- **Tenant & Campus Isolation**: Every query and cache key must scope by `tenant_id` (and `campus_id` when applicable). Never use `SELECT *`.
- **Mandatory AI Disclosure**: Every inbound/outbound call and WebRTC session opens with an explicit automated disclosure naming the school or business.
- **Opt-Out & Human Escalation**: Support `"stop"` / `"opt out"` / DTMF `9` (writes to `voice_opt_outs`) and `"human"` / `"operator"` / DTMF `0` (transfers to configured escalation contact).
- **WAT Quiet Hours**: Outbound PSTN campaigns run strictly between `08:00` and `19:00` `Africa/Lagos` (WAT).

## Detailed References

- [API Contracts, Neon DDL & Redis Keys](./references/api-contracts-and-schema.md)
- [Nigerian Telephony, Tiered Auth & NDPC/NCC Compliance](./references/nigerian-telephony-and-compliance.md)

## Verification Commands

```bash
cd service_voiceai && go test -v ./... && go build ./...
cd service_users && go build ./...
```
