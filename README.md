# Painaidee_CNX

Smart City Hackathon project for Chiang Mai: connecting **Explorers** on LINE OA with under-discovered local **Pulses** from verified **Hosts**, using real Chiang Mai air-quality data while keeping operating costs **≤ 100 THB/month for 100 Explorers**.

## Docs
- Glossary: [CONTEXT.md](./CONTEXT.md)
- Decisions: [docs/adr/](./docs/adr/)

## 5-Person Vibe Coder Ownership (Zero Merge Conflicts)
1. **Person 1 (LINE OA & Bot Flow)**: `src/app/api/line/webhook/route.ts` — LINE Flex Message cards, Rich Menu, Postback for claiming a Pass.
2. **Person 2 (AI Matcher & Chiang Mai Data)**: `src/lib/environment.ts`, `src/data/pulses.ts`, `src/lib/ai-matcher.ts` — Real Chiang Mai PM2.5 + Gemini Flash-Lite ranking & explanation.
3. **Person 3 (Cyber & Trust Layer)**: `src/lib/security.ts` — LINE signature verification, Verified Host check, Anti-scam filter, HMAC Signed Pass verification.
4. **Person 4 (Host Portal & Live Dashboard)**: `src/app/host/page.tsx`, `src/app/dashboard/page.tsx` — Host submits Pulse, scans/verifies Pass code, Live Cost (< 100 THB/mo) & PDPA Privacy status.
5. **Person 5 (Pitch, Business & QA)**: Pitch deck for all 4 judges (Cyber, Investor, AI Tech Business, Normal People) + End-to-end LINE demo rehearsal.

## Quick Start
```bash
npm install
npm run dev
```

Create `.env.local`:
```env
LINE_CHANNEL_ACCESS_TOKEN=your_line_token
LINE_CHANNEL_SECRET=your_line_secret
GEMINI_API_KEY=your_gemini_key
PASS_HMAC_SECRET=your_random_secret
# Optional: TomTom Traffic Flow & Routing API (falls back to baseline peak-hour model when unset)
TOMTOM_API_KEY=
```
