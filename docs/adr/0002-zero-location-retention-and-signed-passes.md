# Zero Location Retention and Signed Passes for Trust and Privacy

Status: accepted

Explorers share their live location in LINE to receive nearby Pulse recommendations, but the system intentionally discards raw GPS coordinates immediately after computing distances and never persists them to the database to comply with PDPA privacy-by-design principles. To prevent coupon farming and fake events, only verified Hosts may publish Pulses, and every claimed Pass is issued as an HMAC-signed, single-use token validated at the venue.
