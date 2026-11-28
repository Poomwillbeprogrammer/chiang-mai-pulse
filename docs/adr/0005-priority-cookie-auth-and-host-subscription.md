# Priority Signed Cookie Auth and Prototype Host Subscription Tiers

Status: accepted

To preserve zero-friction Explorer discovery while enforcing real role boundaries for Host and Admin workflows within the <= 100 THB/month operating budget, Painaidee_CNX keeps Explorer discovery anonymous (zero login, zero stored PII) and secures Host and Admin access with stateless HMAC-SHA256 signed `HttpOnly; SameSite=Lax` cookies (`painaidee_session`) enforced in Next.js Middleware (`/host`, `/dashboard`) and protected API routes (`/api/pulses`, `/api/passes/verify`, `/api/hosts`, `/api/subscriptions`). This avoids external auth SaaS fees and email-verification friction while still preventing unauthenticated publishing, Host impersonation, and unauthorized Admin actions. Alongside role-based access, Painaidee_CNX models a prototype B2B2C Host Subscription tier (`Free` 0 THB, `Pro` 299 THB, `City Partner` 990 THB, no real payment gateway) that enforces active Pulse and Pass quotas and applies a modest ethical discovery boost in AI ranking that never overrides PM2.5 health safety when air quality is unhealthy.

### Hero Spotlight Extension

Paid Subscriptions also unlock **Hero Spotlight** placement on `/` (`Free` = 0 days, `Pro` = 7 days, `City Partner` = 30 days counted from upgrade time) via `src/lib/spotlight.ts`:
- **Verified-Only Gate**: Unverified Hosts are strictly excluded from Hero Spotlight even after upgrading; `/host` displays a pending-verification notice until Admin approval.
- **Health Safety Ordering**: When `Environment Snapshot` flags high PM2.5 (`recommendIndoor = true`), `indoor` Spotlights sort first while `outdoor` Spotlights remain visible with a clear PM2.5 advisory badge so paid Hosts do not vanish without notice.
- **Safe Dual-Mode Persistence**: `spotlightExpiresAt` and `planUpdatedAt` are stored in memory immediately and attempted in Supabase with graceful fallback to `{ plan }` if the columns are not yet migrated.
