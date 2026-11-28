# Painaidee_CNX — Technical Specification (`SPEC.md`)

> **Domain Language** (from `CONTEXT.md`): Always use **Explorer**, **Host**, **Pulse**, **Pass**, and **Environment Snapshot** across code, APIs, DB tables, and UI.

---

## 1. Product Goal, Judges & Twists Matrix

| Requirement | Concrete Implementation in This Spec |
| :--- | :--- |
| **Judge 1: Cyber** | 1) **Zero Location Retention (PDPA)**: Explorer GPS (`lat`/`lng`) is processed strictly in RAM for distance calculation and never written to DB or logs.<br>2) **LINE Webhook Signature**: `x-line-signature` HMAC-SHA256 verification.<br>3) **Verified Hosts + Anti-Scam Filter**: Only verified Hosts can publish Pulses; descriptions are scanned for scam patterns.<br>4) **Signed Single-Use Passes**: HMAC-SHA256 signed, time-limited, single-use Pass codes with rate limiting. |
| **Judge 2: Tech Business / Investor** | **B2B2C Footfall Model**: Free for Explorers; Hosts pay for verified promotion & measurable footfall (Pass redemptions). Unit cost **≤ 1 THB/Explorer/month**. |
| **Judge 3: AI Tech Business** | **Context-Aware AI Matcher**: Combines live Explorer proximity (RAM), mood/text intent, and real Chiang Mai PM2.5 (`Environment Snapshot`) via **Gemini Flash-Lite** to rank indoor/outdoor Pulses and generate 1-line Thai explanations. |
| **Judge 4: Normal People** | **Zero-Friction LINE OA**: No app download. Share location in LINE → receive curated Flex Message carousel + claim instant Pass in < 30 seconds. |
| **Twist A (Real Chiang Mai Data)** | Live Open-Meteo Air Quality API (`pm2_5` across 7 Chiang Mai districts) + TomTom Traffic Flow (with Peak-Hour Baseline fallback) + OpenStreetMap Overpass API + **20 Hosts & 26 real Pulses** across Nimman, Old City, Santitham, Wat Ket, Chang Moi, Suthep, Mae Rim. |
| **Twist B (No New App)** | Primary Explorer UX is **LINE Official Account** (Reply API + Flex Messages + Rich Menu). |
| **Twist C (≤ 100 THB/mo for 100 Explorers)** | LINE Reply API (0 THB) + Vercel Free Tier (0 THB) + Supabase Free Tier (0 THB) + Open-Meteo & OSM (0 THB) + Groq Free Tier (0 THB) or Gemini Flash-Lite (~14.5 THB/mo) with 15–20 min caches & deterministic pre-filter. |

---

## 2. Architecture & 2-Team File Ownership

Single Next.js 15 (App Router, TypeScript, Tailwind CSS) monorepo.

```text
src/
├── types/domain.ts                  # Shared types (frozen contract)
├── lib/
│   ├── security.ts                  # [Team A] LINE sig, HMAC Pass, PDPA hash, anti-scam, rate limit
│   ├── environment.ts               # [Team A] Open-Meteo PM2.5 fetcher + 15-min cache
│   ├── ai-matcher.ts                # [Team A] Pre-filter + Gemini Flash-Lite ranking + fallback
│   ├── store.ts                     # [Team A] Supabase client with automatic in-memory fallback
│   └── line-flex.ts                 # [Team A] LINE Flex Message builders (Carousel + Pass card)
├── data/
│   ├── hosts.ts                     # [Team A] Seed verified Chiang Mai Hosts
│   └── pulses.ts                    # [Team A] 15-30 real Painaidee_CNXs (indoor/outdoor)
└── app/
    ├── page.tsx                     # [Team B] Landing / Quick links to LINE OA, /host, /dashboard
    ├── host/page.tsx                # [Team B] Host Portal (Publish Pulse + Verify/Redeem Pass)
    ├── dashboard/page.tsx           # [Team B] Live Dashboard (Redemptions, PM2.5, PDPA Log, Cost Meter)
    └── api/
        ├── line/webhook/route.ts    # [Team A] LINE OA Webhook (location, text, postback)
        ├── environment/route.ts     # [Team A] GET live Environment Snapshot
        ├── pulses/route.ts          # [Team B] GET active Pulses / POST new Pulse (uses Team A security)
        ├── passes/
        │   ├── claim/route.ts       # [Team A] POST issue signed single-use Pass
        │   └── verify/route.ts      # [Team B] POST verify & redeem Pass at venue
        └── dashboard/metrics/route.ts # [Team B] GET live KPIs, PDPA audit log, Cost Meter
```

> **Team B (Pitch, Business & QA)** also owns `docs/PITCH.md` / slides, B2B2C unit-economics sheet, end-to-end QA against the Demo Script (Section 9), and running the 3-minute live demo.

---

## 3. Database Schema (Supabase PostgreSQL)

> **Dual-Mode Storage (`src/lib/store.ts`)**: If `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set, use Supabase. Otherwise, automatically fall back to an in-memory store seeded with `src/data/hosts.ts` and `src/data/pulses.ts` so local development and demos never block on DB setup.

```sql
-- 1. Verified local Hosts
create table if not exists hosts (
  id text primary key,
  name text not null,
  verified boolean not null default false,
  district text not null,
  contact_line_id text,
  created_at timestamptz not null default now()
);

-- 2. Real-time / time-bound Pulses
create table if not exists pulses (
  id text primary key,
  host_id text not null references hosts(id),
  title text not null,
  description text not null,
  category text not null check (category in ('art','market','workshop','cafe','nature','music')),
  setting text not null check (setting in ('indoor','outdoor')),
  lat double precision not null,
  lng double precision not null,
  district text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  pass_perk text not null,
  max_passes int not null default 50,
  claimed_passes int not null default 0,
  created_at timestamptz not null default now()
);

-- 3. Signed single-use Passes (PDPA: NO Explorer GPS, only salted explorer_hash)
create table if not exists passes (
  id text primary key,
  pulse_id text not null references pulses(id),
  explorer_hash text not null,
  signature text not null unique,
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  redeemed_at timestamptz
);

-- 4. Privacy-safe Telemetry / Audit Log (for Live Dashboard PDPA & Cost Meter)
create table if not exists telemetry_events (
  id bigint generated always as identity primary key,
  event_type text not null check (event_type in ('discovery_ram_only','pass_claimed','pass_redeemed','scam_blocked','rate_limited')),
  explorer_hash text,
  pulse_id text,
  llm_tokens_est int not null default 0,
  gps_persisted boolean not null default false check (gps_persisted = false),
  created_at timestamptz not null default now()
);
```

> **PDPA Enforcement at DB Level**: `telemetry_events` has `gps_persisted boolean not null default false check (gps_persisted = false)` and neither `passes` nor `telemetry_events` has `lat`/`lng` columns.

---

## 4. API Contracts

### 4.1 `POST /api/line/webhook` (Team A)
- **Headers**: `x-line-signature` (verified via `verifyLineSignature(rawBody, sig)` from `src/lib/security.ts`; bypassed only when `NODE_ENV !== "production"` and `LINE_CHANNEL_SECRET` is unset).
- **Handled LINE Events**:
  1. `message.type === "location"`:
     - Extract `latitude`, `longitude` in RAM.
     - Fetch `env = await getChiangMaiEnvironment()`.
     - Call `rankPulses({ lat, lng, env, query: undefined })` → Top 3 Pulses.
     - Log `discovery_ram_only` telemetry (without `lat`/`lng`).
     - Reply with LINE **Flex Message Carousel** (3 cards) via Reply API.
  2. `message.type === "text"`:
     - If text matches a mood/category keyword (e.g., `"กาแฟ"`, `"อาร์ต"`, `"ในร่ม"`, `"ดนตรี"`), run `rankPulses` centered on Chiang Mai Old City (`18.7883, 98.9853`) with `query: text` and reply with Flex Carousel + prompt to share location for exact distance.
     - Otherwise reply with welcome message + Quick Reply button `type: "location"` (`"📍 แชร์โลเคชันหา Pulse ใกล้ตัว"`).
  3. `event.type === "postback"` with `data = "action=claim_pass&pulseId=<id>"`:
     - Check rate limit (`checkRateLimit(explorerHash)` — max 5 claims / hour).
     - Issue signed Pass (`expiresAt = now + 4h`), increment `claimed_passes`, log `pass_claimed`.
     - Reply with **Pass Flex Card** showing Pass Code (`signature`), Pulse title, perk, expiry time, and PDPA badge.
- **Response**: `200 OK` `{ "ok": true }` (always return 200 to LINE after signature check).

### 4.2 `GET /api/environment` (Team A)
- **Response `200 OK`**:
```json
{
  "city": "Chiang Mai",
  "pm25": 42.3,
  "aqiCategory": "unhealthy_sensitive",
  "recommendIndoor": true,
  "source": "Open-Meteo Air Quality (Chiang Mai 18.79°N, 98.99°E)",
  "fetchedAt": "2026-11-28T04:00:00.000Z"
}
```

### 4.3 `GET /api/pulses` & `POST /api/pulses` (Team B + Team A security)
- `GET /api/pulses`: Returns `{ pulses: Pulse[], hosts: Host[] }`.
- `POST /api/pulses`:
  - **Body**: `{ hostId, title, description, category, setting, lat, lng, district, startsAt, endsAt, passPerk, maxPasses }`
  - **Security Checks**:
    1. `hostId` must exist and have `verified === true` → else `403 Forbidden` `{ error: "Host not verified" }`.
    2. `hasSuspiciousContent(title + " " + description + " " + passPerk)` → if true, log `scam_blocked` and return `400 Bad Request` `{ error: "Blocked by Anti-Scam filter" }`.
  - **Response `201 Created`**: `{ pulse: Pulse }`.

### 4.4 `POST /api/passes/verify` (Team B + Team A security)
- **Purpose**: Host enters the 12-char Pass Code at the venue to verify and redeem footfall.
- **Body**: `{ passCode: string, hostId?: string }`
- **Logic**:
  1. Look up Pass by `signature = passCode.trim().toUpperCase()`.
  2. If not found → `404` `{ valid: false, reason: "ไม่พบรหัส Pass นี้ในระบบ" }`.
  3. If `pass.redeemedAt` is already set → `409` `{ valid: false, reason: "Pass นี้ถูกใช้ไปแล้ว", redeemedAt }`.
  4. If `new Date(pass.expiresAt) < new Date()` → `410` `{ valid: false, reason: "Pass หมดอายุแล้ว" }`.
  5. Verify HMAC via `verifyPassSignature(pass.pulseId, pass.explorerHash, pass.expiresAt, pass.signature)`.
  6. Mark `redeemedAt = now`, log `pass_redeemed`.
- **Response `200 OK`**:
```json
{
  "valid": true,
  "pass": { "id": "...", "signature": "A1B2C3D4E5F6", "redeemedAt": "..." },
  "pulse": { "id": "...", "title": "...", "passPerk": "..." }
}
```

### 4.5 `GET /api/dashboard/metrics` (Team B)
- **Response `200 OK`**:
```json
{
  "environment": { "pm25": 42.3, "aqiCategory": "unhealthy_sensitive", "recommendIndoor": true },
  "kpis": {
    "activePulses": 18,
    "verifiedHosts": 12,
    "passesClaimed": 24,
    "passesRedeemed": 11,
    "redemptionRatePct": 45.8,
    "scamsBlocked": 2
  },
  "costMeter": {
    "monthlyBudgetThb": 100,
    "estimatedMonthlyCostThb": 14.5,
    "explorerCount": 100,
    "costPerExplorerThb": 0.15,
    "breakdown": {
      "lineReplyApiThb": 0,
      "vercelAndSupabaseThb": 0,
      "geminiFlashLiteThb": 14.5
    }
  },
  "pdpaAudit": {
    "gpsRowsStored": 0,
    "ramOnlyLookups": 47,
    "recentEvents": [
      { "eventType": "discovery_ram_only", "explorerHash": "9f2a...1c", "gpsPersisted": false, "createdAt": "..." }
    ]
  }
}
```

---

## 5. AI Matcher & Chiang Mai Dataset (`src/lib/ai-matcher.ts`, `src/data/pulses.ts`)

### 5.1 Deterministic Pre-Filter (Always runs first, 0 THB)
1. Filter active Pulses (`claimedPasses < maxPasses`).
2. Compute `distanceKm` in RAM via `computeDistanceKm(lat, lng, pulse.lat, pulse.lng)`.
3. Compute base score:
   - Distance score: `Math.max(0, 10 - distanceKm)`
   - Environment boost: if `env.recommendIndoor` (PM2.5 > 37.5) and `pulse.setting === "indoor"`, add `+6`; if `outdoor`, subtract `-4`.
   - Query match boost: if `query` matches `title`, `description`, `category`, or `district`, add `+5`.
4. Take Top 6 candidates.

### 5.2 Gemini Flash-Lite Ranking (`gemini-2.5-flash-lite`)
- **Input**: Compact JSON of Top 6 candidates (id, title, setting, distanceKm, category, passPerk) + `pm25` + optional `query`.
- **Prompt**: Return strict JSON array of Top 3 `{ pulseId, reasonTh }` where `reasonTh` is a crisp 1-sentence Thai reason referencing distance and PM2.5/setting (e.g., `"ห่างเพียง 0.8 กม. เป็นพื้นที่ในร่มแอร์เย็น หลบฝุ่น PM2.5 ตอนนี้ได้พอดี"`).
- **Fallback**: If `GEMINI_API_KEY` is missing, times out (> 3.5s), or errors, return the Top 3 from the deterministic pre-filter with template Thai reasons. **The bot must never fail.**

### 5.3 Chiang Mai Dataset (`src/data/pulses.ts` + `src/data/hosts.ts`)
- At least **15–20 realistic Painaidee_CNXs** (balanced ~50% `indoor`, ~50% `outdoor`) across districts: **Nimman**, **Old City (คูเมือง)**, **Santitham**, **Chang Moi**, **Wat Ket**, **Mae Rim / Suthep**.
- Every Pulse links to a verified `Host` in `src/data/hosts.ts` and has a compelling `passPerk`.

---

## 6. LINE OA UX & Flex Messages (`src/lib/line-flex.ts`)

1. **Quick Reply (Location Share)**: Attached to welcome/fallback text messages so Explorers tap once (`type: "location"`) instead of hunting for the `+` menu.
2. **Discovery Carousel (Flex Message, 3 Bubbles)**:
   - **Header**: Environment badge (`🟢 PM2.5 18 µg/m³` or `🟠 PM2.5 52 µg/m³ • แนะนำในร่ม`) + `indoor`/`outdoor` pill.
   - **Body**: Pulse title, distance (`0.8 กม. • นิมมาน`), AI 1-line `reasonTh`, Pass perk (`🎁 ฟรีเครื่องดื่มสมุนไพร 1 แก้ว`).
   - **Footer**: Primary button `รับ Pass ฟรี (เหลือ X สิทธิ์)` → `postback` (`action=claim_pass&pulseId=...`).
3. **Pass Confirmation Card (Flex Message)**:
   - Large monospace **Pass Code** (12-char HMAC signature).
   - Pulse title, district, perk, expiry time (`ใช้ได้ถึง HH:mm น.`).
   - Footer note: `🛡️ ยืนยันสิทธิ์ครั้งเดียว • ไม่เก็บพิกัด GPS (PDPA)`.

---

## 7. Cyber & Trust Layer (`src/lib/security.ts`)

Team A extends `src/lib/security.ts` with:
1. `verifyLineSignature(rawBody: string, signatureHeader: string | null): boolean` — HMAC-SHA256 with `LINE_CHANNEL_SECRET`, base64 digest, `crypto.timingSafeEqual`.
2. `checkRateLimit(key: string, maxRequests = 5, windowMs = 60 * 60 * 1000): { allowed: boolean; remaining: number }` — in-memory sliding window map.
3. Expanded `SUSPICIOUS_PATTERNS` anti-scam filter (prepayment demands, shortened URLs, gambling/loan keywords, off-platform LINE ID solicitation).
4. Keep existing `hashExplorerId`, `computeDistanceKm`, `signPass`, `verifyPassSignature` intact and add unit tests / verification script.

---

## 8. พอร์ทัลร้านค้า (`/host`) & แดชบอร์ดเรียลไทม์ (`/dashboard`)

### 8.1 พอร์ทัลร้านค้า (`/host`)
Two clean tabs/cards:
1. **Verify & Redeem Pass (เช็กอินรับสิทธิ์)**:
   - Input for 12-char Pass Code + "ตรวจสอบและใช้สิทธิ์" button → calls `POST /api/passes/verify`.
   - Shows green **Verified & Redeemed** banner (with Pulse title & perk) or red error banner (invalid / already used / expired).
2. **Publish New Pulse (สร้างกิจกรรมใหม่)**:
   - Dropdown of Hosts (include 1 unverified Host in seed data so we can demo the Verified Host gate!).
   - Fields: Title, Description, Category, Setting (`indoor`/`outdoor`), District, Lat/Lng (with Chiang Mai district presets), Pass Perk, Max Passes.
   - Submitting calls `POST /api/pulses` and surfaces Anti-Scam or Unverified Host blocks clearly.

### 8.2 แดชบอร์ดเรียลไทม์ (`/dashboard`)
Auto-refreshes every 5 seconds (or manual refresh button) from `GET /api/dashboard/metrics`:
1. **Top KPI Strip**: พิกัดลับที่เปิดรับอยู่ (`activePulses`), Verified Hosts, Passes Claimed, **Passes Redeemed (Real Footfall)** + Redemption Rate %.
2. **Live Chiang Mai Environment Card**: Real-time PM2.5 value, AQI badge, and active ranking mode (`Indoor Boost ON` / `Balanced`).
3. **Cost Meter Card (Twist C Proof)**: Visual progress bar showing `~14.5 THB / 100 THB` monthly cap for 100 Explorers, with itemized breakdown (LINE Reply API = 0 THB, Vercel/Supabase = 0 THB, Gemini Flash-Lite = ~14.5 THB).
4. **PDPA & Cyber Trust Panel (Judge 1 Proof)**:
   - Big green badge: **`GPS Rows Stored in DB: 0`**.
   - Live feed of recent `telemetry_events` showing salted `explorer_hash` and `gps_persisted: false`, plus count of scams blocked.

---

## 9. 3-Minute Live Demo Script (Team B + Team A)

| Time | Beat | What Happens on Screen | Judge Hit |
| :--- | :--- | :--- | :--- |
| **0:00–0:30** | **The Hook** | Show Chiang Mai's hidden-gem problem & open LINE OA (no app install). | Normal People, Twist B |
| **0:30–1:15** | **Explorer Flow** | Tap Share Location in LINE → receives live PM2.5 + AI-ranked Top 3 Flex Carousel → tap **"รับ Pass ฟรี"** → instant HMAC Pass Code appears. | AI Tech, Twist A, Normal People |
| **1:15–2:00** | **Host Footfall & Cyber** | Switch to `/host` → enter Pass Code → **Green Verified & Redeemed!** Try entering same code again → **Blocked (Already Used)**. Show Anti-Scam block on a fake "โอนเงินล่วงหน้า" Pulse. | Cyber, Tech Business |
| **2:00–2:40** | **Live Dashboard** | Switch to `/dashboard` → show Footfall counter ticked up, **GPS Rows Stored: 0 (PDPA)**, and **Cost Meter: ~15 THB / 100 THB/month** for 100 Explorers. | Cyber, Tech Business, Twist C |
| **2:40–3:00** | **Business Close** | B2B2C unit economics: ≤ 1 THB/Explorer/mo cost, Hosts pay per verified footfall. | Tech Business / Investor |
