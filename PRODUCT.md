# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Explorers** in Chiang Mai discovering nearby hidden-gem activities via LINE OA (primary) and the web showcase (`/`), claiming single-use Passes in under 30 seconds without installing an app.
- **Hosts** (verified local Chiang Mai organizers, venues, cafes, galleries, community spaces) using `/host` to publish Pulses and verify/redeem Explorer Passes at the venue.
- **Hackathon Judges & City Stakeholders** (Cyber, Tech Business/Investor, AI Tech Business, Normal People) evaluating `/`, `/host`, and `/dashboard` during live demonstrations.

## Product Purpose

Painaidee_CNX is a hyper-local Smart City discovery and measurable footfall platform that connects Explorers nearby with under-discovered Chiang Mai events and venues in real time while verifying Hosts, protecting Explorer location privacy (PDPA), and keeping total operating cost at or below 100 THB/month per 100 Explorers.

## Positioning

Unlike generic map or review apps that require downloads, track user GPS history, or leave venues without measurable ROI, Painaidee_CNX runs zero-install via LINE OA Reply API, processes Explorer GPS strictly in RAM (never stored), adapts recommendations live to real Chiang Mai PM2.5 (`Environment Snapshot`) using Gemini Flash-Lite, and proves real footfall via HMAC-SHA256 single-use Passes.

## Operating Context

- **Four core web routes**:
  - `/` — **สำรวจพิกัดลับ** (`Explorer`): live Chiang Mai PM2.5 Environment Snapshot, `Quick-Vibe` search & filter dropdown (`เลี่ยงคนเยอะ (โล่ง)` + 4-group filters), District & Auto-Trip toolbar, and interactive Demo Pass claim.
  - `/host` — **พอร์ทัลร้านค้า** (`Host`): venue check-in (12-char Pass verification & redemption), Verified Host พิกัดลับ (`Pulse`) publishing with Anti-Scam gating, and Subscription tier management.
  - `/dashboard` — **แดชบอร์ดเรียลไทม์** (`Live Dashboard`): auto-refreshing (5s) Smart City metrics with Leaflet PM2.5 & Crowd Density Map, Footfall KPIs, Cost Meter (≤ 100 THB/mo for 100 Explorers), and PDPA Zero-GPS Audit Log (`GPS Rows Stored: 0`).
  - `/login` — Role-based login for Hosts and Admins.
- **Primary mobile entry**: LINE Official Account webhook (`/api/line/webhook`) using free Reply API and Flex Messages.

## Capabilities and Constraints

- **Domain Glossary (`CONTEXT.md`)**: Always use **Explorer**, **Host**, **Pulse**, **Pass**, **Environment Snapshot**, **Trip**, **Admin**, and **Subscription**.
- **Cyber & PDPA**: Zero Explorer GPS persistence (`gps_persisted = false`), HMAC-signed single-use Passes, Verified Host gate (`403`), Anti-Scam filter (`400`), sliding-window rate limiter (`429`), and LINE signature verification (`401`).
- **Budget & Stack**: Next.js 15 App Router + TypeScript, Open-Meteo Chiang Mai PM2.5 API (15-min cache), TomTom Traffic Flow API with Peak-Hour Baseline fallback (20-min cache), OpenStreetMap Overpass API, Groq Free Tier / Gemini 2.5 Flash-Lite with deterministic fallback, Dual-Mode Store (Supabase or automatic in-memory fallback).
- **Copy Flexibility**: UX copy may be tightened for clarity and scannability while preserving all domain terms, factual metrics, and API contracts.

## Brand Commitments

- **Name**: Painaidee_CNX
- **Language**: Thai-first product copy (`พิกัดลับ`, `สำรวจพิกัดลับ`, `แดชบอร์ดเรียลไทม์`, `พอร์ทัลร้านค้า`) with concise English technical/domain labels where clear (`PM2.5`, `PDPA`, `HMAC-SHA256`, `Explorer`, `Host`, `Pass`). Internal code/API models use `Pulse` (`/api/pulses`).

## Evidence on Hand

- Live Open-Meteo Chiang Mai PM2.5 feed (`/api/environment`) and Traffic/Crowd feed (`/api/traffic`).
- 20 seeded Chiang Mai Hosts (19 verified + 1 `host-unverified-demo` for live security demo) and 26 balanced indoor/outdoor Pulses across 7 districts (`src/data/hosts.ts`, `src/data/pulses.ts`), each with a unique photo in `public/images/pulses/`.
- Live telemetry & Cost Meter metrics endpoint (`/api/dashboard/metrics`) showing `gpsRowsStored: 0` and itemized cost breakdown (`≤ 100 THB/mo` for 100 Explorers).

## Product Principles

1. **Zero-Friction & Honest Utility**: Every screen proves the mechanism immediately without marketing fluff or fake claims.
2. **Trust Visible at a Glance**: PDPA Zero-GPS, Verified Host status, and single-use HMAC validation are clear, verifiable operational states.
3. **Environment-Aware Local Discovery**: Real Chiang Mai PM2.5 conditions visibly shape recommendations between indoor sanctuaries and outdoor venues.
4. **Frugal by Architecture**: Every layer respects the ≤ 1 THB/Explorer/month unit economics.
