# Nigerian Telephony, Tiered Auth & NDPC/NCC Compliance

## 1. Cost & Margin Protection (Nigeria)

- Every PSTN call incurs Nigerian telco termination + STT/LLM/TTS compute costs.
- Never offer unlimited PSTN minutes on low-tier plans. Enforce:
  1. **Setup fee** (agent configuration, voice persona, knowledge base, ERP integration)
  2. **Monthly platform subscription** (included minutes + dashboard + workflows)
  3. **Usage overage** (billed per connected minute in kobo/NGN)
- Keep **ClassroomPRO Learning Support** on **WebRTC** by default so student study minutes do not incur PSTN termination charges.

## 2. Two-Tier Caller Verification (CampusPRO)

- **Tier 0 (Public — No Auth Required)**:
  - School hours, term resumption dates, PTA meeting dates, general admission requirements, fee schedule ranges, directions.
- **Tier 1 (Verified Parent / Staff Required)**:
  - Student-specific fee balances, attendance status, clinic/exeat updates, results availability.
  - Verification flow: Match caller phone against `campus_parents` AND validate either the parent's **4-digit Ward Pickup PIN** or an inline **Termii SMS OTP** (`service_users` `/api/v1/auth/send-phone-otp`).

## 3. NDPC & NCC Operational Checklist

1. **Automated Disclosure**: First utterance of every call must disclose that the caller is speaking with an automated assistant on behalf of `[Tenant Name]`.
2. **Opt-Out Registry**: Check `voice_opt_outs` (hashed E.164 phone) before dialing any outbound campaign. Honor spoken `"stop"` / `"opt out"` or DTMF `9` immediately.
3. **Human Escalation**: Honor `"human"` / `"operator"` / `"bursar"` / DTMF `0` by transferring or logging `outcome = "ESCALATED"`.
4. **Quiet Hours**: Enforce `08:00–19:00` `Africa/Lagos` (WAT) on outbound PSTN campaigns.
5. **PII & Transcript Hygiene**: Never log raw JWTs, Termii OTPs, or unredacted student PII in server logs. Store transcripts with tenant-scoped retention.
6. **Language Rollout Gate**: Launch with clear Nigerian English first; enable Pidgin, Yoruba, Igbo, or Hausa per tenant only after real-call audio quality validation.
