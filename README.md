# Painaidee_CNX

Smart City Hackathon project for Chiang Mai: connecting **Explorers** on LINE OA and Web with under-discovered local **Pulses** from verified **Hosts**, using real Chiang Mai air-quality (PM2.5) and traffic/crowd data while keeping operating costs **≤ 100 THB/month for 100 Explorers** (**0 THB/mo** with Groq Free Tier, or **~14.5 THB/mo** with Gemini Flash-Lite fallback).

## Docs
- Glossary: [CONTEXT.md](./CONTEXT.md)
- Product Overview: [PRODUCT.md](./PRODUCT.md)
- Technical Spec: [docs/SPEC.md](./docs/SPEC.md)
- Pitch & Demo Runbook: [docs/PITCH.md](./docs/PITCH.md)
- Traffic & Crowd Spec: [trafic.md](./trafic.md)
- Architecture Decisions: [docs/adr/](./docs/adr/)

## Core Architecture
1. **LINE OA & Bot Flow**: `src/app/api/line/webhook/route.ts` — Lanna Field Guide LINE Flex Message cards (cover photos, Google Maps links, per-district PM2.5 & crowd badges), Quick Reply, Trip Mode (`จัดทริป`), Postback for claiming a Pass.
2. **AI Matcher, Environment & Traffic**: `src/lib/environment.ts` (Open-Meteo PM2.5 across 7 districts, 15-min cache), `src/lib/traffic.ts` (TomTom Traffic Flow 20-min cache + Peak-Hour Baseline fallback; canonical labels `โล่ง` / `คึกคัก` / `หนาแน่น`), `src/lib/osm-places.ts` (OpenStreetMap Overpass), `src/lib/ai-matcher.ts` (Groq `llama-3.1-8b-instant` 0 THB primary → Gemini 2.5 Flash-Lite → deterministic fallback).
3. **Cyber, Auth & Subscription Layer**: `src/lib/security.ts`, `src/lib/auth.ts`, `src/middleware.ts` — Zero-login Explorer discovery, HMAC-SHA256 signed `HttpOnly` Cookie Auth (`painaidee_session`) for Host & Admin, Verified Host gate, Anti-scam filter, Chiang Mai Geo-Fence, Host Subscription quotas (`Free` / `Pro` / `City Partner`, `402` gate), and HMAC-SHA256 Signed Single-Use Passes.
4. **Web App (`/`, `/host`, `/dashboard`, `/login`)**:
   - `/`: Explorer Pulse Showcase (`20 Hosts` [19 verified + 1 unverified demo], `26 Pulses` across 7 districts with 7 local photos in `public/images/`, Google ratings/reviews, live PM2.5 & crowd badges, Thai natural-language search, Trip Planner, Instant Demo Pass).
   - `/host`: Host Portal (Cookie Auth required — verify/redeem Pass, submit geo-fenced Pulse, Subscription tier management).
   - `/dashboard`: Live Smart City Dashboard (5s auto-refresh — public Leaflet PM2.5 & Crowd Map and Cost Meter ≤ 100 THB/mo, plus Admin-gated PDPA Zero-GPS Audit Log & Host Verification Queue).
   - `/login`: Role-based sign-in for Hosts and Admins.

## Quick Start
```bash
cd chiang-mai-pulse
npm install
npm run dev
```

Create `.env.local`:
```env
LINE_CHANNEL_ACCESS_TOKEN=your_line_token
LINE_CHANNEL_SECRET=your_line_secret
GROQ_API_KEY=your_groq_key
GEMINI_API_KEY=your_gemini_key
TOMTOM_API_KEY=your_tomtom_key
PASS_HMAC_SECRET=your_random_secret
```
*(All external AI/Traffic/Supabase keys are optional for local demo — the app includes automatic deterministic and in-memory fallbacks.)*
