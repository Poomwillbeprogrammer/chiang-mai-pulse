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
