# 0006. Client-Side TH/EN i18n Provider and Static Bilingual Catalog

Date: 2026-11-29

## Status

Accepted

## Context

Painaidee_CNX serves both local Chiang Mai Explorers (Thai) and international visitors (English). While the domain vocabulary (`Explorer`, `Host`, `Pulse`, `Pass`, `Spotlight`) is established in `CONTEXT.md`, the web interface originally rendered Thai-only copy and lacked an accessible language switcher. We need a bilingual (`TH` / `EN`) experience across all public and portal views without breaking the `<= 100 THB/month` operating budget, without altering route paths or authentication middleware, and without disturbing the responsive layout dimensions on desktop, iPad, or mobile screens.

## Decision

We implement client-side bilingualism (`"th"` default, `"en"` toggle) via a React `LanguageProvider` (`src/lib/i18n.tsx`) backed by `localStorage` and a `painaidee_lang` cookie, paired with a static TypeScript English dictionary (`src/lib/i18n-pulses.ts`) covering all UI copy, districts, categories, crowd levels, common API error messages, and the 26 seeded Pulses.

The switcher sits at the far right of `TopNav` as a compact *Lanna Field Guide* segmented pill (`GlobeIcon + TH | EN`, 1px border, zero drop shadow). On desktop it trails the navigation links within the existing `54px` header; on mobile (`<= 760px`) it sits on the right edge of the brand row so the scrollable navigation row remains full-width and header height stays unchanged.

## Consequences

- **Positive**: Zero runtime LLM translation cost (0 THB), instant zero-latency switching, zero route/middleware changes (`src/middleware.ts` stays untouched), and full layout parity across desktop, iPad, and mobile.
- **Positive**: English Quick-Vibe queries (`"quiet cafe nimman"`, `"indoor"`, `"acoustic music"`) match locally against the static English Pulse catalog at zero token cost.
- **Negative / Trade-off**: Newly published Host Pulses stored dynamically in Supabase display their original Host-authored title, description, and Pass perk text without automatic machine translation, though all surrounding UI chrome, district badges, category labels, and status tags localize automatically.
