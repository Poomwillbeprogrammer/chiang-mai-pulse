# Leaflet District PM2.5 Map and Curated Google Maps Snapshots

Status: accepted

To render live per-district Chiang Mai PM2.5 data with animated dust-particle overlays on `/dashboard` and display venue photos, ratings, and Google reviews on `/` without breaking the ≤ 100 THB/month operating budget (Twist C) or requiring Google Cloud billing/credit-card keys, Painaidee_CNX uses Leaflet with free CARTO Voyager tiles and batched Open-Meteo Air Quality readings (cached 15 minutes), paired with curated venue photos, Google rating/review snapshots, and direct Google Maps deep links. We rejected Google Maps JavaScript API and live Google Places API calls because per-request billing risks exceeding the 100 THB/month cap and static Google Maps `<iframe>` embeds cannot render custom particle overlays.
