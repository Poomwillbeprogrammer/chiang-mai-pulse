# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Explorers** in Chiang Mai discovering nearby hidden-gem activities via LINE OA (primary) and the web showcase (`/`), claiming single-use Passes in under 30 seconds without installing an app.
- **Hosts** (verified local Chiang Mai organizers, venues, cafes, galleries, community spaces) using `/host` to publish Pulses and verify/redeem Explorer Passes at the venue.
- **Hackathon Judges & City Stakeholders** (Cyber, Tech Business/Investor, AI Tech Business, Normal People) evaluating `/`, `/host`, and `/dashboard` during live demonstrations.

## Product Purpose

Chiang Mai Pulse is a hyper-local Smart City discovery and measurable footfall platform that connects Explorers nearby with under-discovered Chiang Mai events and venues in real time while verifying Hosts, protecting Explorer location privacy (PDPA), and keeping total operating cost at or below 100 THB/month per 100 Explorers.

## Positioning

Unlike generic map or review apps that require downloads, track user GPS history, or leave venues without measurable ROI, Chiang Mai Pulse runs zero-install via LINE OA Reply API, processes Explorer GPS strictly in RAM (never stored), adapts recommendations live to real Chiang Mai PM2.5 (`Environment Snapshot`) using Gemini Flash-Lite, and proves real footfall via HMAC-SHA256 single-use Passes.

## Operating Context

- **Three core web routes**:
  - `/` — Explorer Pulse Showcase, live Chiang Mai PM2.5 Environment Snapshot, and interactive Demo Pass claim.
  - `/host` — Host Portal for venue check-in (12-char Pass verification & redemption) and Verified Host Pulse publishing with Anti-Scam gating.
  - `/dashboard` — Auto-refreshing (5s) Live Smart City Dashboard proving Footfall KPIs, live PM2.5 ranking mode, Cost Meter (≤ 100 THB/mo for 100 Explorers), and PDPA Zero-GPS Audit Log (`GPS Rows Stored: 0`).
- **Primary mobile entry**: LINE Official Account webhook (`/api/line/webhook`) using free Reply API and Flex Messages.

## Capabilities and Constraints

- **Domain Glossary (`CONTEXT.md`)**: Always use **Explorer**, **Host**, **Pulse**, **Pass**, and **Environment Snapshot** (never substitute User, Merchant, Post, Coupon, or Weather data).
- **Cyber & PDPA**: Zero Explorer GPS persistence (`gps_persisted = false`), HMAC-signed single-use Passes, Verified Host gate (`403`), Anti-Scam filter (`400`), sliding-window rate limiter (`429`), and LINE signature verification (`401`).
- **Budget & Stack**: Next.js 15 App Router + TypeScript, Open-Meteo Chiang Mai PM2.5 API (15-min cache), Gemini 2.5 Flash-Lite with deterministic fallback, Dual-Mode Store (Supabase or automatic in-memory fallback).
- **Copy Flexibility**: UX copy may be tightened for clarity and scannability while preserving all domain terms, factual metrics, and API contracts.

## Brand Commitments

- **Name**: Chiang Mai Pulse
- **Language**: Thai-first product copy with concise English technical/domain labels where clear (`PM2.5`, `PDPA`, `HMAC-SHA256`, `Explorer`, `Host`, `Pulse`, `Pass`).

## Evidence on Hand

- Live Open-Meteo Chiang Mai PM2.5 feed (`/api/environment`).
- 12 seeded Chiang Mai Hosts (11 verified + 1 `host-unverified-demo` for live security demo) and 18 balanced indoor/outdoor Chiang Mai Pulses (`src/data/hosts.ts`, `src/data/pulses.ts`).
- Live telemetry & Cost Meter metrics endpoint (`/api/dashboard/metrics`) showing `gpsRowsStored: 0` and itemized cost breakdown (`≤ 100 THB/mo` for 100 Explorers).

## Product Principles

1. **Zero-Friction & Honest Utility**: Every screen proves the mechanism immediately without marketing fluff or fake claims.
2. **Trust Visible at a Glance**: PDPA Zero-GPS, Verified Host status, and single-use HMAC validation are clear, verifiable operational states.
3. **Environment-Aware Local Discovery**: Real Chiang Mai PM2.5 conditions visibly shape recommendations between indoor sanctuaries and outdoor venues.
4. **Frugal by Architecture**: Every layer respects the ≤ 1 THB/Explorer/month unit economics.
