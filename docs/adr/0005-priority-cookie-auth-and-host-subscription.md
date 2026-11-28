# Priority Signed Cookie Auth and Prototype Host Subscription Tiers

Status: accepted

To preserve zero-friction Explorer discovery while enforcing real role boundaries and preventing Pass pumping within the <= 100 THB/month operating budget, Painaidee_CNX keeps Explorer discovery anonymous (zero login to browse, search, plan trips, and view the live map) and enforces stateless HMAC-SHA256 signed `HttpOnly; SameSite=Lax` cookies (`painaidee_session`) across `explorer`, `host`, and `admin` roles. Web Pass claiming (`POST /api/passes/claim`) requires a valid session (triggering a quick inline Explorer sign-in modal with 3 demo Explorer accounts or instant registration), binds `explorerHash` strictly to the server session rather than client-provided IDs, enforces 1 Pass per Pulse per account plus a 5-claims/hour rate limit, and blocks `explorer` sessions from `/host`, Host/Admin APIs, and `POST /api/passes/verify`. Alongside role-based access, Painaidee_CNX models a prototype B2B2C Host Subscription tier (`Free` 0 THB, `Pro` 299 THB, `City Partner` 990 THB, no real payment gateway) that enforces active Pulse and Pass quotas and applies a modest ethical discovery boost in AI ranking that never overrides PM2.5 health safety when air quality is unhealthy.

### Hero Spotlight Extension

Paid Subscriptions also unlock **Hero Spotlight** placement on `/` (`Free` = 0 days, `Pro` = 7 days, `City Partner` = 30 days counted from upgrade time) via `src/lib/spotlight.ts`:
- **Verified-Only Gate**: Unverified Hosts are strictly excluded from Hero Spotlight even after upgrading; `/host` displays a pending-verification notice until Admin approval.
- **Health Safety Ordering**: When `Environment Snapshot` flags high PM2.5 (`recommendIndoor = true`), `indoor` Spotlights sort first while `outdoor` Spotlights remain visible with a clear PM2.5 advisory badge so paid Hosts do not vanish without notice.
- **Safe Dual-Mode Persistence**: `spotlightExpiresAt` and `planUpdatedAt` are stored in memory immediately and attempted in Supabase with graceful fallback to `{ plan }` if the columns are not yet migrated.
