export interface Host {
  id: string;
  name: string;
  verified: boolean;
  district: string;
  contactLineId?: string;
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

export interface EnvironmentSnapshot {
  city: "Chiang Mai";
  pm25: number;
  aqiCategory: "good" | "moderate" | "unhealthy_sensitive" | "unhealthy";
  recommendIndoor: boolean;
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
}

export interface DashboardMetrics {
  environment: EnvironmentSnapshot;
  kpis: {
    activePulses: number;
    verifiedHosts: number;
    passesClaimed: number;
    passesRedeemed: number;
    redemptionRatePct: number;
    scamsBlocked: number;
  };
  costMeter: {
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
  pdpaAudit: {
    gpsRowsStored: 0;
    ramOnlyLookups: number;
    recentEvents: TelemetryEvent[];
  };
}
