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

Unlike generic map or review apps that require downloads, track user GPS history, or leave venues without measurable ROI, Painaidee_CNX runs zero-install via LINE OA Reply API, processes Explorer GPS strictly in RAM (never stored), adapts recommendations live to real Chiang Mai PM2.5 (`Environment Snapshot`) and Traffic/Crowd Density (`โล่ง` / `คึกคัก` / `หนาแน่น`) using Groq Free Tier (`llama-3.1-8b-instant`, 0 THB) with Gemini 2.5 Flash-Lite fallback, and proves real footfall via HMAC-SHA256 single-use Passes.

## Operating Context

- **Four core web routes**:
  - `/` — **สำรวจพิกัดลับ** (`Explorer`, zero-login discovery): rotating **Hero Spotlight** carousel for verified `City Partner` (30d) & `Pro` (7d) Hosts with PM2.5 Snapshot & Pass claim (prompts quick Explorer sign-in on Pass claim to prevent pumping; 1 Pass per Pulse per account), `Quick-Vibe` Thai natural-language search & filter dropdown (`เลี่ยงคนเยอะ (โล่ง)` + 4-group filters), District & Auto-Trip toolbar, and floating bottom-left LINE OA CTA (`แชทหาพิกัดลับผ่าน LINE OA`).
  - `/host` — **พอร์ทัลร้านค้า** (`Host` / `Admin`, signed Cookie Auth): venue check-in (12-char Pass verification & redemption), Verified Host พิกัดลับ (`Pulse`) publishing with Anti-Scam, Geo-Fence, and Subscription quota (`402`) gating, plus Subscription tier management (`Free` 0d / `Pro` 7d / `City Partner` 30d Hero Spotlight) with remaining Spotlight days indicator.
  - `/dashboard` — **แดชบอร์ดเรียลไทม์** (`Live Dashboard`): auto-refreshing (5s) Smart City metrics with role-scoped KPIs (**Public**: `activePulses` count + PM2.5 Snapshot + public Leaflet PM2.5 & Crowd Density Map; **Host**: own shop's open/claimed/redeemed Pass metrics + full-width per-Pulse Pass summary; **Admin**: full city-wide Pass, Footfall, `scamsBlocked`, Cost Meter `0–14.5 THB/mo`, PDPA Zero-GPS Audit Log `GPS Rows Stored: 0`, and Host Verification Queue).
  - `/login` — HMAC-SHA256 signed `HttpOnly` Cookie Auth (`painaidee_session`) with 3 Explorer test accounts (`explorer1`–`explorer3`), Explorer quick-signup, and Host / Admin demo accounts.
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
- 20 seeded Chiang Mai Hosts (19 verified + 1 `host-unverified-demo` for live security demo) and 26 balanced indoor/outdoor Pulses across 7 districts (`นิมมาน`, `คูเมือง`, `สันติธรรม`, `ช้างม่อย`, `วัดเกต`, `สุเทพ`, `แม่ริม`), with 7 local photos in `public/images/` (`hero-doi-suthep.jpg`, `cat-*.jpg`) plus Google ratings/reviews and Google Maps deep links.
- Live telemetry & Cost Meter metrics endpoint (`/api/dashboard/metrics`) showing `gpsRowsStored: 0` and itemized cost breakdown (`≤ 100 THB/mo` for 100 Explorers).

## Product Principles

1. **Zero-Friction & Honest Utility**: Every screen proves the mechanism immediately without marketing fluff or fake claims.
2. **Trust Visible at a Glance**: PDPA Zero-GPS, Verified Host status, and single-use HMAC validation are clear, verifiable operational states.
3. **Environment-Aware Local Discovery**: Real Chiang Mai PM2.5 conditions visibly shape recommendations between indoor sanctuaries and outdoor venues.
4. **Frugal by Architecture**: Every layer respects the ≤ 1 THB/Explorer/month unit economics.
