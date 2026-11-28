# Painaidee_CNX — Technical Specification (`SPEC.md`)

> **Domain Language** (from `CONTEXT.md`): Always use **Explorer**, **Host**, **Pulse**, **Pass**, **Environment Snapshot**, **Trip**, **Admin**, **Subscription**, and **Spotlight** across code, APIs, DB tables, and UI.

---

## 1. Product Goal, Judges & Twists Matrix

| Requirement | Concrete Implementation in This Spec |
| :--- | :--- |
| **Judge 1: Cyber** | 1) **Zero Location Retention (PDPA)**: Explorer GPS (`lat`/`lng`) is processed strictly in RAM for distance calculation and never written to DB or logs.<br>2) **LINE Webhook Signature**: `x-line-signature` HMAC-SHA256 verification.<br>3) **Priority Cookie Auth & RBAC**: Zero-login Explorer discovery; HMAC-SHA256 signed `HttpOnly; SameSite=Lax` cookie (`painaidee_session`) enforced across `explorer`, `host`, and `admin` roles (Web Pass claim requires session + binds `explorerHash` server-side + 1 Pass/Pulse limit; `/host`, `/api/pulses`, `/api/passes/verify` lock out Explorers).<br>4) **Verified Hosts, Geo-Fence & Anti-Scam Filter**: Only verified Hosts can publish Pulses within Chiang Mai bounds with valid opening hours; descriptions are scanned for scam patterns.<br>5) **Signed Single-Use Passes**: HMAC-SHA256 signed, time-limited, single-use Pass codes with rate limiting. |
| **Judge 2: Tech Business / Investor** | **B2B2C Footfall & Subscription Model**: Free for Explorers; Host **Subscription** tiers (`Free` 0 THB: 1 Pulse / 20 Passes / 0d Spotlight; `Pro` 299 THB: 5 Pulses / 100 Passes / **7d Hero Spotlight** +2 boost; `City Partner` 990 THB: unlimited Pulses / 500 Passes / **30d Hero Spotlight** +3 boost) enforced via `402` quota gate. Unit cost **0 THB/mo** with Groq Free Tier (or **≤ 1 THB/Explorer/month** with Gemini fallback). |
| **Judge 3: AI Tech Business** | **Context-Aware AI Matcher**: Combines live Explorer proximity (RAM), natural Thai intent (`parseExplorerIntent`), per-district Chiang Mai PM2.5 (`Environment Snapshot`), Traffic/Crowd Density (`โล่ง` / `คึกคัก` / `หนาแน่น`), and ethical Featured Host boost via **Groq Free Tier (`llama-3.1-8b-instant`, 0 THB)** → **Gemini 2.5 Flash-Lite** → deterministic fallback. |
| **Judge 4: Normal People** | **Zero-Friction LINE OA**: No app download. Share location or type natural Thai in LINE → receive Lanna Field Guide Flex Message carousel (or multi-stop Trip) + claim instant Pass in < 30 seconds. |
| **Twist A (Real Chiang Mai Data)** | Live Open-Meteo Air Quality API (`pm2_5` across 7 Chiang Mai districts, 15-min cache) + TomTom Traffic Flow (optional `TOMTOM_API_KEY`, 20-min cache, Peak-Hour Baseline fallback) + OpenStreetMap Overpass API + **20 Hosts (19 verified + 1 `host-unverified-demo`) & 26 real Pulses** across `นิมมาน`, `คูเมือง`, `สันติธรรม`, `ช้างม่อย`, `วัดเกต`, `สุเทพ`, `แม่ริม` with 7 local photos in `public/images/` (`hero-doi-suthep.jpg`, `cat-*.jpg`) + Google ratings/reviews + Google Maps deep links. |
| **Twist B (No New App)** | Primary Explorer UX is **LINE Official Account** (Reply API + Flex Messages + Quick Reply). |
| **Twist C (≤ 100 THB/mo for 100 Explorers)** | LINE Reply API (0 THB) + Vercel Free Tier (0 THB) + Supabase Free Tier (0 THB) + Open-Meteo, OSM & TomTom Free Tier (0 THB) + **Groq Free Tier (`llama-3.1-8b-instant`, 0 THB)** primary → Gemini 2.5 Flash-Lite (~14.5 THB/mo) fallback with 15–20 min caches & deterministic pre-filter. |

---

## 2. Architecture & 2-Team File Ownership

Single Next.js 15 (App Router, TypeScript, Tailwind CSS) monorepo.

```text
src/
├── middleware.ts                    # HMAC-SHA256 Cookie Auth guard for /host & Admin routes
├── types/domain.ts                  # Shared types (frozen contract)
├── lib/
│   ├── security.ts                  # [Team A] LINE sig, HMAC Pass, PDPA hash, anti-scam, rate limit
│   ├── auth.ts                      # [Team A] HMAC-SHA256 signed HttpOnly cookie auth (Host/Admin)
│   ├── environment.ts               # [Team A] Open-Meteo PM2.5 fetcher (7 districts, 15-min cache)
│   ├── traffic.ts                   # [Team A] TomTom Traffic Flow (20-min cache) + Peak-Hour Baseline
│   ├── osm-places.ts                # [Team A] OpenStreetMap Overpass Chiang Mai places (0 THB)
│   ├── ai-matcher.ts                # [Team A] Pre-filter + Groq / Gemini Flash-Lite + Trip planner
│   ├── store.ts                     # [Team A] Supabase client with automatic in-memory fallback
│   └── line-flex.ts                 # [Team A] Lanna Field Guide LINE Flex builders (Pulse/Trip/Pass)
├── data/
│   ├── hosts.ts                     # [Team A] 20 Chiang Mai Hosts (19 verified + 1 unverified demo)
│   └── pulses.ts                    # [Team A] 26 seeded Pulses across 7 Chiang Mai districts
└── app/
    ├── page.tsx                     # [Team B] Explorer Showcase (/, zero-login, Thai search, Trip)
    ├── login/page.tsx               # [Team A] Role-based sign-in for Host & Admin
    ├── host/page.tsx                # [Team B] Host Portal (Publish Pulse, Subscription, Verify Pass)
    ├── dashboard/page.tsx           # [Team B] Live Dashboard (PM2.5 & Crowd Map, Cost Meter, Admin Queue & PDPA)
    └── api/
        ├── line/webhook/route.ts    # [Team A] LINE OA Webhook (location, Thai intent, Trip, postback)
        ├── environment/route.ts     # [Team A] GET live 7-district Environment Snapshot
        ├── traffic/route.ts         # [Team A] GET live 7-district Traffic & Crowd Snapshot
        ├── places/chiangmai/route.ts# [Team A] GET OpenStreetMap Overpass Chiang Mai places
        ├── search/intent/route.ts   # [Team A] POST natural Thai query -> structured Explorer intent
        ├── auth/{login,logout,me}/route.ts # [Team A] Signed HttpOnly cookie session endpoints
        ├── hosts/route.ts           # [Team B] GET Hosts / PATCH verification request & Admin approval
        ├── subscriptions/route.ts   # [Team B] GET/POST Host Subscription tiers (Free/Pro/City Partner)
        ├── pulses/route.ts          # [Team B] GET active Pulses / POST new Pulse (Auth + Quota + Geo-Fence)
        ├── passes/
        │   ├── claim/route.ts       # [Team A] POST issue signed single-use Pass
        │   └── verify/route.ts      # [Team B] POST verify & redeem Pass at venue
        ├── dashboard/metrics/route.ts # [Team B] GET live KPIs, PDPA audit log, Cost Meter
        └── health/route.ts          # [Team A] GET service health check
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
     - Parse natural Thai intent via `parseExplorerIntent(text)`: if `durationHours` is detected (e.g., `"จัดทริป 4 ชม."`), run `buildLineTrip` and reply with `buildTripCarouselFlex`; if a mood/category/district keyword matches, run `rankPulses` centered on Chiang Mai Old City (`18.7883, 98.9853`) and reply with `buildPulseCarouselFlex`.
     - Otherwise reply with welcome message + clean Quick Reply buttons (`แชร์โลเคชันใกล้ตัว`, `จัดทริป 4 ชม.`, `คาเฟ่ในร่ม`, `อาร์ต & คราฟต์`, `ดนตรีเย็นนี้`).
  3. `event.type === "postback"` with `data = "action=claim_pass&pulseId=<id>"`:
     - Check rate limit (`checkRateLimit(explorerHash)` — max 5 claims / hour).
     - Issue signed Pass (`expiresAt = now + 4h`), increment `claimed_passes`, log `pass_claimed`.
     - Reply with **Pass Flex Card** (`buildPassConfirmationFlex`) showing Pass Code (`signature`), Pulse title, perk, expiry time (`Asia/Bangkok`), and `HMAC-SHA256 · Zero GPS Stored` footer.
- **Response**: `200 OK` `{ "ok": true }` (always return 200 to LINE after signature check).

### 4.2 `GET /api/environment`, `GET /api/traffic`, `GET /api/places/chiangmai`, `POST /api/search/intent` (Team A)
- `GET /api/environment`: Returns live Open-Meteo PM2.5 readings across 7 Chiang Mai districts (15-min cache) and `recommendIndoor` flag.
- `GET /api/traffic`: Returns live TomTom Traffic Flow (20-min cache) with Peak-Hour Baseline fallback across 7 districts and canonical crowd labels (`โล่ง` `< 35%`, `คึกคัก` `35–70%`, `หนาแน่น` `> 70%`).
- `GET /api/places/chiangmai`: Returns OpenStreetMap Overpass Chiang Mai places (0 THB).
- `POST /api/search/intent`: Accepts `{ query }` and returns structured `{ district, vibe, durationHours, preferIndoor }` via `parseExplorerIntent`.

### 4.3 `GET /api/pulses` & `POST /api/pulses` (Team B + Team A security)
- `GET /api/pulses`: Returns `{ pulses: Pulse[], hosts: Host[] }`.
- `POST /api/pulses`:
  - **Body**: `{ hostId, title, description, category, setting, lat, lng, district, startsAt, endsAt, passPerk, maxPasses }`
  - **Auth, Quota & Security Checks**:
    1. Valid `painaidee_session` cookie (`host` or `admin`) required → else `401 Unauthorized`; Hosts may only publish for their own `hostId` (IDOR lock).
    2. `hostId` must exist and have `verified === true` → else `403 Forbidden` `{ error: "Host not verified" }`.
    3. Host **Subscription** quota gate (`Free`: 1 active Pulse / max 20 Passes; `Pro`: 5 active Pulses / max 100 Passes; `City Partner`: unlimited / max 500 Passes) → else `402 Payment Required`.
    4. Chiang Mai Geo-Fence bounds, valid time window (`startsAt < endsAt`), duplicate check, and `hasSuspiciousContent(...)` Anti-Scam filter (logs `scam_blocked`) → else `400 Bad Request`.
  - **Response `201 Created`**: `{ pulse: Pulse }`.

### 4.4 `POST /api/auth/{login,logout,me}`, `GET/PATCH /api/hosts`, `GET/POST /api/subscriptions`, `GET /api/health`
- `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`: Issue, clear, and inspect the HMAC-SHA256 signed `HttpOnly; SameSite=Lax` cookie (`painaidee_session`) for `host` and `admin` roles.
- `/api/hosts`: List Hosts (`GET`) and submit verification requests or Admin approve/revoke (`PATCH`).
- `/api/subscriptions`: List Subscription plans (`GET`) and switch a Host's active plan (`POST`, Host-owner or Admin).
- `/api/health`: Service liveness check.

### 4.5 `POST /api/passes/verify` (Team B + Team A security)
- **Purpose**: Host enters the 12-char Pass Code at the venue to verify and redeem footfall (requires `painaidee_session` cookie).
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

### 4.6 `GET /api/dashboard/metrics` (Team B)
- **Response `200 OK`**:
```json
{
  "environment": { "pm25": 42.3, "aqiCategory": "unhealthy_sensitive", "recommendIndoor": true },
  "kpis": {
    "activePulses": 26,
    "verifiedHosts": 19,
    "passesClaimed": 24,
    "passesRedeemed": 11,
    "redemptionRatePct": 45.8,
    "scamsBlocked": 2
  },
  "costMeter": {
    "monthlyBudgetThb": 100,
    "estimatedMonthlyCostThb": 0,
    "explorerCount": 100,
    "costPerExplorerThb": 0,
    "breakdown": {
      "lineReplyApiThb": 0,
      "vercelAndSupabaseThb": 0,
      "aiMatcherThb": 0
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
2. Compute `distanceKm` in RAM via `computeDistanceKm(lat, lng, pulse.lat, pulse.lng)` and resolve per-district PM2.5 + Traffic/Crowd (`โล่ง` / `คึกคัก` / `หนาแน่น`).
3. Compute base score:
   - Distance score: `Math.max(0, 10 - distanceKm)`
   - Environment boost: if per-district PM2.5 > 37.5 (`recommendIndoor`) and `pulse.setting === "indoor"`, add `+6`; if `outdoor`, subtract `-4`.
   - Query match boost: if `query` matches `title`, `description`, `category`, or `district`, add `+5`.
   - Ethical Featured Host boost: `Pro` (`+2`) / `City Partner` (`+3`), disabled for outdoor Pulses when PM2.5 > 37.5 so paid tiers never override health safety.
4. Take Top 6 candidates.

### 5.2 Groq Free Tier Primary / Gemini Flash-Lite Fallback Ranking
- **Primary**: **Groq Free Tier (`llama-3.1-8b-instant`, 0 THB)** when `GROQ_API_KEY` is set → **0 THB/month (`0 THB/Explorer`)**.
- **Secondary Fallback**: **Gemini 2.5 Flash-Lite (`gemini-2.5-flash-lite`, ~14.5 THB/mo)** when `GEMINI_API_KEY` is set.
- **Deterministic Fallback**: If keys are missing, time out, or error, return the Top 3 (or multi-stop Trip via `buildLineTrip`) from the deterministic pre-filter with template Thai reasons. **The bot must never fail.**

### 5.3 Chiang Mai Dataset (`src/data/pulses.ts` + `src/data/hosts.ts`)
- **20 Chiang Mai Hosts** (19 verified + 1 `host-unverified-demo`) and **26 realistic Pulses** (balanced `indoor`/`outdoor`) across 7 districts: **`นิมมาน`**, **`คูเมือง`**, **`สันติธรรม`**, **`ช้างม่อย`**, **`วัดเกต`**, **`สุเทพ`**, **`แม่ริม`**.
- 7 curated local cover photos in `public/images/` (`hero-doi-suthep.jpg`, `cat-*.jpg`) plus Google ratings/reviews and Google Maps deep links.

---

## 6. LINE OA UX & Flex Messages (`src/lib/line-flex.ts`)

Designed with the **Lanna Field Guide** daylight palette (`#F5F3EE`, `#FFFFFF`, `#14181F`, `#C84B31`, `#0D7A5F`, `#995800`) and zero emoji chrome:
1. **Quick Reply**: Clean one-tap chips (`แชร์โลเคชันใกล้ตัว`, `จัดทริป 4 ชม.`, `คาเฟ่ในร่ม`, `อาร์ต & คราฟต์`, `ดนตรีเย็นนี้`).
2. **Discovery Carousel (`buildPulseCarouselFlex`, 3 Bubbles)**:
   - **Hero**: `16:10` Chiang Mai cover photo.
   - **Body**: District + `INDOOR`/`OUTDOOR` + per-district PM2.5 + Crowd label (`โล่ง` / `คึกคัก` / `หนาแน่น`) + optional `FEATURED` tag, Pulse title, 1-line Thai AI reason, Google rating & review count, distance & time window, and ruled Pass perk strip.
   - **Footer**: Primary Terracotta button (`รับ Pass ฟรี · เหลือ X`) → `postback`, plus secondary `เปิด Google Maps` URI button.
3. **Trip Carousel (`buildTripCarouselFlex`)**: Numbered `STOP 01`–`STOP 03` editorial Trip cards with cover photo, hop distance & estimated travel minutes, Google Maps link, and Pass postback.
4. **Pass Confirmation Card (`buildPassConfirmationFlex`)**: Crisp daylight ticket with Jade `#0D7A5F` top bar, large spaced 12-char Pass Code, expiry time in `Asia/Bangkok`, and `HMAC-SHA256 · Zero GPS Stored` footer.

---

## 7. Cyber & Trust Layer (`src/lib/security.ts`)

Team A extends `src/lib/security.ts` with:
1. `verifyLineSignature(rawBody: string, signatureHeader: string | null): boolean` — HMAC-SHA256 with `LINE_CHANNEL_SECRET`, base64 digest, `crypto.timingSafeEqual`.
2. `checkRateLimit(key: string, maxRequests = 5, windowMs = 60 * 60 * 1000): { allowed: boolean; remaining: number }` — in-memory sliding window map.
3. Expanded `SUSPICIOUS_PATTERNS` anti-scam filter (prepayment demands, shortened URLs, gambling/loan keywords, off-platform LINE ID solicitation).
4. Keep existing `hashExplorerId`, `computeDistanceKm`, `signPass`, `verifyPassSignature` intact and add unit tests / verification script.

---

## 8. พอร์ทัลร้านค้า (`/host`) & แดชบอร์ดเรียลไทม์ (`/dashboard`)

### 8.1 พอร์ทัลร้านค้า (`/host` — Cookie Auth Required)
Protected by `painaidee_session` (`host` or `admin` via `/login`):
1. **Verify & Redeem Pass (เช็กอินรับสิทธิ์)**:
   - Input for 12-char Pass Code + "ตรวจสอบและใช้สิทธิ์" button → calls `POST /api/passes/verify`.
   - Shows Jade **Verified & Redeemed** banner (with Pulse title & perk) or Crimson error banner (invalid / already used `409` / expired `410`).
2. **Host Subscription Tier (`Free` / `Pro` / `City Partner`)**:
   - Displays active tier, Hero Spotlight duration (`0` / `7` / `30` days) & remaining days, live Pulse/Pass quota usage, and instant demo upgrade switching via `POST /api/subscriptions`.
3. **Publish New Pulse (สร้างกิจกรรมใหม่)**:
   - Bound to authenticated Host (`hostId` IDOR lock; Admin may choose any Host), with opening/closing hours, geo-fenced Chiang Mai district presets, and clear `402` (Quota), `403` (Unverified Host), and `400` (Geo-Fence / Anti-Scam) feedback.

### 8.2 แดชบอร์ดเรียลไทม์ (`/dashboard`)
Auto-refreshes every 5 seconds from role-filtered `GET /api/dashboard/metrics` (enforced server-side via `painaidee_session`):
1. **Role-Scoped KPI Strip**:
   - **Public (unauthenticated)**: Shows only `activePulses` (พิกัดลับที่เปิดรับอยู่) + live PM2.5 status without duplicate login prompts. (`passesClaimed`, `passesRedeemed`, `scamsBlocked`, `costMeter`, and `pdpaAudit` are omitted from both API payload and UI.)
   - **Host (`host` session)**: Shows strictly that Host's `activePulses`, total open Pass quota (`totalPassesOpen` / remaining), and Pass claimed/redeemed counts + full-width per-Pulse Pass breakdown table.
   - **Admin (`admin` session)**: Shows all 4 city-wide KPIs (`activePulses`, `passesClaimed`, `passesRedeemed`, `scamsBlocked`).
2. **Live Chiang Mai Leaflet Map** (public): Toggle between **โหมด PM2.5** (7 districts, Open-Meteo 15-min cache) and **โหมดความหนาแน่น (โล่ง/คึกคัก/หนาแน่น)** (`#0d7a5f` / `#b45309` / `#c84b31`).
3. **Cost Meter Card (Twist C Proof, Admin-only)**: Shows **`0 THB / 100 THB`** (`0 THB/Explorer`) when Groq Free Tier is active, or `~14.5 THB / 100 THB` with Gemini Flash-Lite fallback.
4. **Admin PDPA Audit Log & Host Verification Queue** (`admin` role via `/login`):
   - **`GPS Rows Stored in DB: 0`**, live `telemetry_events` feed (`gps_persisted: false`), scams blocked, and one-click Approve / Revoke for pending Hosts (`PATCH /api/hosts`).

---

## 9. 3-Minute Live Demo Script (Team B + Team A)

| Time | Beat | What Happens on Screen | Judge Hit |
| :--- | :--- | :--- | :--- |
| **0:00–0:30** | **The Hook** | Show Chiang Mai's hidden-gem problem & open LINE OA (no app install). | Normal People, Twist B |
| **0:30–1:15** | **Explorer Flow** | Tap Share Location in LINE (or search Thai naturally on `/`) → receives live per-district PM2.5 + Crowd (`โล่ง`/`คึกคัก`/`หนาแน่น`) + AI-ranked Top 3 Flex Carousel → tap **"รับ Pass ฟรี"** → instant HMAC Pass Code appears. | AI Tech, Twist A, Normal People |
| **1:15–2:00** | **Host Footfall, Subscription & Cyber** | Sign in at `/login` → `/host`: redeem Pass (**Verified & Redeemed!**) → replay same code (**409 Blocked**). Show Free tier `402` quota gate → upgrade to `Pro`, plus Geo-Fence (`400`) and Anti-Scam block (`400`). | Cyber, Tech Business |
| **2:00–2:40** | **Live Dashboard** | Switch to `/dashboard` → show Footfall counter, Leaflet PM2.5 / Crowd map, Admin Verification Queue & **GPS Rows Stored: 0 (PDPA)**, and **Cost Meter: 0–14.5 THB / 100 THB/month** for 100 Explorers. | Cyber, Tech Business, Twist C |
| **2:40–3:00** | **Business Close** | B2B2C unit economics: `0 THB/Explorer/mo` (Groq Free Tier), Host Subscriptions (`Free` 0 / `Pro` 299 / `City Partner` 999 THB) + verified footfall. | Tech Business / Investor |
