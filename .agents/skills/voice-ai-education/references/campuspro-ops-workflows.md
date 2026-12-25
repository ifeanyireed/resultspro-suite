# CampusPRO Operational Voice AI Workflows

## 1. `service_campuspro` Tool Hooks

- `GET/POST /api/v1/campus/fees/payment-promises`: Records parent payment promises (`campus_fee_payment_promises`) with `invoice_id`, `promised_amount`, `promised_date`, `call_session_id` without altering `amount_paid`.
- `POST /api/v1/campus/voice/verify-parent`: Tier-1 caller verification matching normalized phone + 4-digit `pickup_pin` (or OTP verified flag) against `campus_parents` / `campus_parent_wards`.
- `GET /api/v1/campus/voice/school-brief` & `GET /api/public/campus/voice/school-brief`: Returns approved term dates, upcoming academic events/notices, and admissions info scoped by `tenant_id` / `campus_id`.
- Existing endpoints reused by `service_voiceai`:
  - `GET/POST /api/v1/campus/admissions` (create `INQUIRY` with `lead_source = "Voice AI"`, book `TOUR_SCHEDULED`)
  - `GET /api/v1/campus/fees` (live invoice balance check at dial time)
  - `GET /api/v1/campus/notices`, `GET /api/v1/campus/timetable`, `GET /api/v1/campus/summary`

## 2. `scholars_ng/web_app` UI Mount Points

- **Admin Command Center**: `/admin/campus-os/voice-ai` (`VoiceAIManager.tsx`) registered in `admin/campus-os/layout.tsx`, `admin/campus-os/page.tsx`, and `admin/campus-os/components.tsx`, gated by `hasModule('voice_education')`.
  - 6 sub-tabs: *Agents & Templates* (with Live Call Simulator), *Knowledge Base*, *Outbound Campaigns*, *Phone Numbers & Routing*, *Call Logs & Outcomes*, *Minutes & Billing*.
- **Public Admissions Widget**: `VoiceAdmissionsWidget.tsx` mounted on school public workspace pages (`[tenant]/page.tsx`) for instant WebRTC/voice inquiries and tour booking.
- **In-Workflow Links**:
  - `AdmissionsManager.tsx` -> *"Voice AI Follow-Up"* -> `/admin/campus-os/voice-ai?subtab=campaigns&type=ADMISSIONS_FOLLOWUP`
  - `FinancialsManager.tsx` -> *"AI Fee Reminder Calls"* -> `/admin/campus-os/voice-ai?subtab=campaigns&type=FEE_REMINDER`
- **Parent Portal (`parent/campus-os/page.tsx`)**: Voice call opt-in/opt-out preferences and 4-digit voice verification PIN card.

## 3. Commercial KPIs

- Track **Voice AI Attach Rate** (`ERP schools buying Voice AI / Eligible ERP schools * 100`), tour bookings from Voice AI, fee promise-to-pay conversion, and cost per connected minute.
