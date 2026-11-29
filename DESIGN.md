---
name: Painaidee_CNX
description: Lanna Field Guide & Civic Ledger design system for hyper-local Smart City discovery, Pass verification, and PDPA telemetry.
colors:
  terracotta-ink: "#c84b31"
  terracotta-hover: "#a83b24"
  jade-verified: "#0d7a5f"
  amber-aqi: "#995800"
  crimson-block: "#b91c1c"
  stone-paper: "#f5f3ee"
  ledger-sheet: "#ffffff"
  stone-tint: "#ece8df"
  hairline-rule: "#d8d2c6"
  hairline-strong: "#b6ae9e"
  charcoal-ink: "#14181f"
  slate-secondary: "#464e5c"
  muted-caption: "#636b78"
typography:
  display:
    fontFamily: "Anuphan, system-ui, sans-serif"
    fontSize: "2.1rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Anuphan, system-ui, sans-serif"
    fontSize: "1.15rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Anuphan, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Anuphan, system-ui, sans-serif"
    fontSize: "0.8rem"
    fontWeight: 600
    lineHeight: 1.4
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.9rem"
    fontWeight: 700
    lineHeight: 1.4
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
components:
  button-primary:
    backgroundColor: "{colors.terracotta-ink}"
    textColor: "{colors.ledger-sheet}"
    rounded: "{rounded.md}"
    padding: "9px 16px"
  button-primary-hover:
    backgroundColor: "{colors.terracotta-hover}"
  button-jade:
    backgroundColor: "{colors.jade-verified}"
    textColor: "{colors.ledger-sheet}"
    rounded: "{rounded.md}"
    padding: "9px 16px"
  button-outline:
    backgroundColor: "{colors.ledger-sheet}"
    textColor: "{colors.charcoal-ink}"
    rounded: "{rounded.md}"
    padding: "9px 16px"
  input-field:
    backgroundColor: "{colors.ledger-sheet}"
    textColor: "{colors.charcoal-ink}"
    rounded: "{rounded.md}"
    padding: "9px 12px"
  sheet-container:
    backgroundColor: "{colors.ledger-sheet}"
    textColor: "{colors.charcoal-ink}"
    rounded: "{rounded.lg}"
    padding: "22px 24px"
---

# Design System: Painaidee_CNX

## Overview

**Creative North Star: "Lanna Field Guide & Civic Ledger"**

Painaidee_CNX is designed as a daylight civic instrument rather than a dark-mode software template. Built on warm stone-linen paper (`#f5f3ee`) and crisp white ruled sheets (`#ffffff`), it brings clarity to live Chiang Mai PM2.5 readings, district Pulse discovery, single-use Pass verification, and PDPA zero-GPS audit trails in any ambient lighting—from outdoor cafes to bright hackathon presentation rooms.

Every screen relies on structural 1px hairlines (`#d8d2c6`), tabular numerals, and semantic color reserved exclusively for operational state. Decorative gradients, glass blurs, neon glow shadows, and generic card grids are intentionally absent.

**Key Characteristics:**
- Daylight stone-paper ground with flat, high-contrast hairline boundaries.
- Strict tabular monospace alignment for HMAC Pass codes, PM2.5 measurements, and audit logs.
- State-only color coding: terracotta brick for primary actions, jade for verified/healthy states, amber for PM2.5 indoor advisories, crimson for security rejections.
- Crisp 1.5px-stroke geometric SVG icons replacing emoji chrome.

## Colors

The palette is restrained and daylight-first, anchoring high-density Thai and numeric information on warm stone paper with one primary civic accent and clear operational status tones.

### Primary
- **Terracotta Ink** (`#c84b31`): Primary CTAs (`ออกรหัส Pass ทดสอบ`, `เผยแพร่พิกัดลับ`), text selection background, and keyboard focus rings. Hover shifts to `#a83b24`.

### Secondary
- **Jade Verified** (`#0d7a5f`): Pass check-in confirmation (`VERIFIED & REDEEMED`), PDPA `GPS Rows Stored: 0` seals, healthy air status, and the Cost Meter fill.

### Tertiary
- **Amber AQI** (`#995800`): PM2.5 Indoor Boost alerts (`> 37.5 µg/m³`) and outdoor Pulse tags.
- **Crimson Block** (`#b91c1c`): Unverified Host (`403`), Anti-Scam (`400`), and duplicate Pass replay (`409`) rejection banners.

### Neutral
- **Stone Paper** (`#f5f3ee`): Page canvas background and inactive pill fills.
- **Ledger Sheet** (`#ffffff`): Primary sheet, form, and table surfaces.
- **Stone Tint** (`#ece8df`): Table header rows and hover wash on outline controls.
- **Hairline Rule** (`#d8d2c6`): Standard 1px structural dividers, sheet borders, and ledger row separators.
- **Charcoal Ink** (`#14181f`): Headings, primary body text, active filter chips, and brand mark.
- **Slate Secondary** (`#464e5c`): Descriptions, table metadata, and field labels.

### Named Rules
**The State-Only Color Rule.** Saturated hues appear solely on primary actions and operational status badges (`jade`, `amber`, `crimson`), never as background decoration.

## Typography

**Display & Body Font:** Anuphan (weights 400, 500, 600, 700; fallback `system-ui, sans-serif`)
**Mono Font:** JetBrains Mono (weights 500, 700; fallback `ui-monospace, monospace`)

**Character:** Anuphan keeps Thai script legible and compact across dense ledger rows and form labels without decorative quirks, while JetBrains Mono locks PM2.5 readings, Pass codes, coordinates, and timestamps into crisp tabular columns (`font-variant-numeric: tabular-nums`).

### Hierarchy
- **Display** (`700`, `2.1rem` / `1.65rem` mobile, `1.15` line-height, `-0.03em`): Page titles (`Painaidee_CNX`, `พอร์ทัลร้านค้า`, `Painaidee_CNX แดชบอร์ดเรียลไทม์`).
- **Headline** (`700`, `1.15rem`, `1.3` line-height, `-0.015em`): Sheet and ledger section titles.
- **Body** (`400`, `1rem` lead / `0.88rem`–`0.9rem` dense copy, `1.55` line-height, max `62ch` on prose): Explanations and Pulse descriptions.
- **Label** (`600`, `0.75rem`–`0.82rem`): Table headers, field labels, and status pills.
- **Mono** (`500`/`700`, `0.78rem`–`2.25rem` for KPIs): Pass signatures, PM2.5 values, quota ratios, and hashes.

### Named Rules
**The No-Kicker Rule.** Page titles (`<h1>`) stand on their own without eyebrow labels or category kickers above them.

## Layout

Content sits inside a centered `1180px` container (`1.75rem` top padding, `1.25rem` horizontal gutter). The landing view uses an asymmetric `split-desk` hero pairing editorial overview and live Environment Snapshot with the Instant Pass Desk, followed directly below the hero banner by the full-width `Quick-Vibe` search bar (including the `เลี่ยงคนเยอะ (โล่ง)` toggle and 4-group filter dropdown), a compact District & Auto-Trip toolbar, and the 3-column พิกัดลับ (`Pulse`) card grid. พอร์ทัลร้านค้า (`/host`) uses a `split-desk` layout separating check-in from พิกัดลับ creation. แดชบอร์ดเรียลไทม์ (`/dashboard`) opens with a 4-cell hairline-divided KPI strip collapsing to `2x2` below `960px`. Ledger rows collapse cleanly to stacked single-column entries below `760px`.

## Elevation & Depth

**Flat Hairline Layering.** Surfaces carry zero drop shadows. Depth and hierarchy come strictly from contrast between Stone Paper (`#f5f3ee`), Ledger Sheet (`#ffffff`), Stone Tint (`#ece8df`), and 1px solid borders (`#d8d2c6` / `#b6ae9e`).

### Named Rules
**The Zero-Shadow Rule.** Never add ambient, glow, or hard-offset box shadows; separate planes with crisp 1px rules instead.

## Shapes

Sharp architectural corners across the system: `4px` on pills and meter tracks, `6px` on buttons, inputs, and inline notices, and `8px` on outer sheets and ledger tables. Instant Pass stamps use a `1px dashed` jade border (`#0d7a5f`) to signify a physical check-in ticket.

## Components

### Buttons
- **Shape:** Subtle rounded rectangle (`6px` radius).
- **Primary:** Terracotta Ink (`#c84b31`) fill with white text, `9px 16px` padding (`btn-primary`).
- **Secondary / Outline:** Ledger Sheet (`#ffffff`) fill with `1px solid #b6ae9e` border (`btn-outline`), shifting to `#ece8df` on hover.
- **Jade Action:** Jade Verified (`#0d7a5f`) fill for venue Pass redemption (`btn-jade`).

### Chips
- **Style:** `1px solid #d8d2c6` border on `#ffffff`, `5px` radius, `0.8rem` weight `600`.
- **State:** Selected chip flips to Charcoal Ink (`#14181f`) background with white text (`chip-active`).

### Sheets & Ledgers
- **Corner Style:** `8px` radius.
- **Background:** Ledger Sheet (`#ffffff`) with `1px solid #d8d2c6` border.
- **Rows:** Separated by `1px solid #d8d2c6` horizontal dividers with subtle `#faf9f6` hover tint.

### Inputs / Fields
- **Style:** `1px solid #b6ae9e` stroke, `#ffffff` fill, `6px` radius, `9px 12px` padding.
- **Focus:** Border transitions to `#c84b31` with a `2px solid #c84b31` (`2px` offset) `:focus-visible` ring.

### Navigation
- Sticky `54px` top bar (`#ffffff`) with `1px solid #d8d2c6` bottom rule, dark square brand mark, route links highlighting the active page with `#f5f3ee` fill and `#b6ae9e` border, and a compact `1.5px`-stroke Globe + `TH | EN` segmented language toggle (far right on desktop; right edge of brand row on mobile `<= 760px` to preserve bar height and zero horizontal overflow).

## Do's and Don'ts

### Do:
- **Do** use `font-variant-numeric: tabular-nums` and `JetBrains Mono` on all Pass codes, PM2.5 readings, quotas, and timestamps.
- **Do** keep inline feedback notices (`notice-jade`, `notice-crimson`) framed with a uniform `1px` border.
- **Do** use 1.5px–1.75px stroke inline SVG icons (`src/components/Icons.tsx`) for all UI affordances.

### Don't:
- **Don't** place kickers or eyebrows above headings.
- **Don't** use gradient fills, backdrop blur glass, or glowing shadows.
- **Don't** use Unicode emojis as UI chrome or icon substitutes.
- **Don't** add `border-left` or `border-right` stripes thicker than `1px` on notices or cards.
