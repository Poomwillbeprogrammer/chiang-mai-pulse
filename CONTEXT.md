# Painaidee_CNX

A local discovery and footfall platform for Chiang Mai that connects people nearby with under-discovered events and venues while verifying hosts and protecting user privacy.

## Language

**Explorer**:
A person in Chiang Mai using the service to discover nearby activities, events, or venues.
_Avoid_: User, tourist, customer

**Host**:
A verified local organizer, venue owner, or community group that publishes activities or places in Chiang Mai.
_Avoid_: Merchant, vendor, admin, partner

**Pulse** *(UI display: พิกัดลับ)*:
A real-time or time-bound local event, activity, or venue highlight published by a Host for Explorers to visit.
_Avoid_: Post, listing, ad, promotion

**Pass**:
A time-limited, single-use check-in or discount entitlement claimed by an Explorer for a specific Pulse to drive and measure real footfall.
_Avoid_: Coupon, voucher, ticket, code

**Environment Snapshot**:
Current real-world Chiang Mai conditions (such as PM2.5 air quality and weather) used to rank indoor versus outdoor Pulses.
_Avoid_: Weather data, sensor feed

**Trip**:
A time-boxed sequence of nearby Pulses curated for an Explorer's available duration, time window, and current Environment Snapshot.
_Avoid_: Tour package, booking itinerary

**Admin**:
A platform operator who verifies Hosts, monitors city-wide PDPA audit logs, and manages system-wide Pulses.
_Avoid_: Superuser, host

**Subscription**:
A Host's active service tier (`Free`, `Pro`, `City Partner`) that governs Pulse/Pass quotas and discovery priority.
_Avoid_: Billing, membership
