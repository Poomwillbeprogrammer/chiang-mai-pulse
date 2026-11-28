# Next.js Monorepo on Vercel, Supabase, and Gemini Flash-Lite

Status: accepted

For a 5-person vibe-coding team in a timeboxed hackathon, Chiang Mai Pulse uses a single Next.js (App Router) repository deployed on Vercel Free Tier, with Supabase Free Tier for Hosts, Pulses, and Pass redemption records, and Gemini Flash-Lite for ranking and explanation. Keeping the LINE Webhook API routes and the Host Portal / Live Dashboard in one repo avoids CORS and multi-service deployment overhead while staying within the ≤ 100 THB/month budget.
