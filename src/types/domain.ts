export type UserRole = "explorer" | "host" | "admin";

export type SubscriptionPlan = "free" | "pro" | "city_partner";

export type CrowdLevel = "low" | "moderate" | "high";

export interface SessionUser {
  role: "explorer" | "host" | "admin";
  username: string;
  displayName: string;
  hostId?: string;
}

export interface Host {
  id: string;
  name: string;
  verified: boolean;
  district: string;
  contactLineId?: string;
  plan?: SubscriptionPlan;
  verificationRequested?: boolean;
  spotlightExpiresAt?: string | null;
  planUpdatedAt?: string | null;
}

export interface HeroSpotlightItem {
  pulse: Pulse;
  hostName: string;
  plan: "pro" | "city_partner";
  spotlightDaysRemaining: number;
  spotlightExpiresAt: string;
  planUpdatedAt?: string | null;
  pm25Advisory: boolean;
}

export interface GoogleReview {
  author: string;
  rating: number;
  text: string;
  relativeTime: string;
}

export interface Pulse {
  id: string;
  hostId: string;
  title: string;
  description: string;
  category: "art" | "market" | "workshop" | "cafe" | "nature" | "music";
  setting: "indoor" | "outdoor";
  lat: number;
  lng: number;
  district: string;
  startsAt: string;
  endsAt: string;
  passPerk: string; // e.g., "ฟรีเครื่องดื่มสมุนไพร 1 แก้วเมื่อเช็กอิน"
  maxPasses: number;
  claimedPasses: number;
  imageUrl?: string;
  googleRating?: number;
  googleReviewCount?: number;
  googleReviews?: GoogleReview[];
  googleMapsUrl?: string;
  crowdLevel?: CrowdLevel;
  crowdScore?: number;
  estimatedTravelMinutes?: number;
}

export interface Pass {
  id: string;
  pulseId: string;
  explorerHash: string; // Salted hash of LINE userId (PDPA)
  signature: string; // HMAC-SHA256 signature
  issuedAt: string;
  expiresAt: string;
  redeemedAt?: string;
}

export interface DistrictPm25 {
  district: string;
  lat: number;
  lng: number;
  pm25: number;
  aqiCategory: "good" | "moderate" | "unhealthy_sensitive" | "unhealthy";
  recommendIndoor: boolean;
}

export interface EnvironmentSnapshot {
  city: "Chiang Mai";
  pm25: number;
  aqiCategory: "good" | "moderate" | "unhealthy_sensitive" | "unhealthy";
  recommendIndoor: boolean;
  source: string;
  fetchedAt: string;
  districts?: DistrictPm25[];
}

export interface DistrictTraffic {
  district: string;
  lat: number;
  lng: number;
  currentSpeed: number;
  freeFlowSpeed: number;
  congestionRatio: number;
  crowdScore: number;
  crowdLevel: CrowdLevel;
  source: string;
  fetchedAt: string;
}

export interface TrafficSnapshot {
  city: "Chiang Mai";
  districts: DistrictTraffic[];
  averageCongestionPct: number;
  source: string;
  fetchedAt: string;
}

export type TelemetryEventType =
  | "discovery_ram_only"
  | "pass_claimed"
  | "pass_redeemed"
  | "scam_blocked"
  | "rate_limited";

export interface TelemetryEvent {
  id: string;
  eventType: TelemetryEventType;
  explorerHash?: string;
  pulseId?: string;
  llmTokensEst: number;
  gpsPersisted: false;
  createdAt: string;
}

export interface RankedPulse {
  pulse: Pulse;
  distanceKm: number;
  reasonTh: string;
  crowdLevel?: CrowdLevel;
  crowdScore?: number;
  estimatedTravelMinutes?: number;
}

export interface HostPulseMetric {
  pulseId: string;
  title: string;
  district: string;
  maxPasses: number;
  claimedPasses: number;
  remainingPasses: number;
  redeemedPasses: number;
}

export interface HostDashboardMetrics {
  hostId: string;
  hostName: string;
  activePulses: number;
  totalPulses: number;
  totalPassesOpen: number;
  totalPassesRemaining: number;
  passesClaimed: number;
  passesRedeemed: number;
  redemptionRatePct: number;
  pulses: HostPulseMetric[];
}

export interface DashboardMetrics {
  viewerRole: "public" | "host" | "admin";
  environment: EnvironmentSnapshot;
  traffic?: TrafficSnapshot;
  kpis: {
    activePulses: number;
    verifiedHosts?: number;
    passesClaimed?: number;
    passesRedeemed?: number;
    redemptionRatePct?: number;
    scamsBlocked?: number;
  };
  hostMetrics?: HostDashboardMetrics;
  costMeter?: {
    monthlyBudgetThb: number;
    estimatedMonthlyCostThb: number;
    explorerCount: number;
    costPerExplorerThb: number;
    breakdown: {
      lineReplyApiThb: number;
      vercelAndSupabaseThb: number;
      geminiFlashLiteThb: number;
    };
  };
  pdpaAudit?: {
    gpsRowsStored: 0;
    ramOnlyLookups: number;
    recentEvents: TelemetryEvent[];
  };
}
