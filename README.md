# Painaidee_CNX (Chiang Mai Pulse)

Smart City Hackathon project for Chiang Mai: connecting **Explorers** on LINE OA and Web with under-discovered local **Pulses** from verified **Hosts**, using real Chiang Mai air-quality (PM2.5) and traffic/crowd data while keeping operating costs **≤ 100 THB/month for 100 Explorers**.

## Docs
- Glossary: [CONTEXT.md](./CONTEXT.md)
- Product Overview: [PRODUCT.md](./PRODUCT.md)
- Technical Spec: [docs/SPEC.md](./docs/SPEC.md)
- Pitch & Demo Runbook: [docs/PITCH.md](./docs/PITCH.md)
- Traffic & Crowd Spec: [trafic.md](./trafic.md)
- Architecture Decisions: [docs/adr/](./docs/adr/)

## Core Architecture
1. **LINE OA & Bot Flow**: `src/app/api/line/webhook/route.ts` — LINE Flex Message cards, Quick Reply, Trip Planner (`จัดทริป`), Postback for claiming a Pass.
2. **AI Matcher, Environment & Traffic**: `src/lib/environment.ts` (Open-Meteo PM2.5), `src/lib/traffic.ts` (TomTom Traffic Flow + Peak-Hour Baseline), `src/lib/osm-places.ts`, `src/lib/ai-matcher.ts` (Groq / Gemini Flash-Lite + deterministic fallback).
3. **Cyber & Trust Layer**: `src/lib/security.ts`, `src/lib/auth.ts` — LINE signature verification, Verified Host gate, Anti-scam filter, HMAC-SHA256 Signed Pass verification, Cookie Auth (`host`/`admin`).
4. **Web App (`/`, `/host`, `/dashboard`, `/login`)**:
   - `/`: Explorer Pulse Showcase (`26 Pulses` with unique images, live PM2.5 & crowd badges, Trip Planner, Instant Demo Pass).
   - `/host`: Host Portal (verify/redeem Pass, submit Pulse, subscription tier management).
   - `/dashboard`: Live Smart City Dashboard (5s auto-refresh, Leaflet PM2.5 & Crowd Map, Cost Meter ≤ 100 THB/mo, PDPA Zero-GPS Audit Log).
   - `/login`: Role-based login for Hosts and Admins.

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
