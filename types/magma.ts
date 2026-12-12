import type { MagmaAlertLevel } from "./cuak";

export type { MagmaAlertLevel };

export type MagmaVolcanoStatusCode = 1 | 2 | 3 | 4;

export type MagmaSourceStatus =
  | "live"
  | "cached"
  | "stale_rate_limited"
  | "stale_error"
  | "unavailable";

export interface MagmaBffResponse<T> {
  data: T | null;
  sourceStatus: MagmaSourceStatus;
  fetchedAt: string;
  retryAfterSeconds: number | null;
  notice: string | null;
}

export interface MagmaVolcanoItem {
  code: string;
  smithsonianId: number | null;
  name: string;
  regency: string;
  province: string;
  nearestCity: string;
  elevationMasl: number;
  latitude: number;
  longitude: number;
  statusLevel: MagmaVolcanoStatusCode;
  alertLevel: MagmaAlertLevel;
  hasVona: boolean;
  sinceDate: string | null;
  sinceTimezone: string | null;
}

export interface MagmaStatusDateVolcanoEntry {
  name: string;
  effectiveDate: string;
}

export interface MagmaStatusDateLevel {
  level: MagmaVolcanoStatusCode;
  statusLabel: string;
  count: number;
  volcanoes: MagmaStatusDateVolcanoEntry[];
}

export interface MagmaStatusDateSummary {
  levels: MagmaStatusDateLevel[];
}

export interface MagmaGunungApiDashboardLevel {
  level: MagmaVolcanoStatusCode;
  statusLabel: string;
  count: number;
  volcanoNames: string[];
}

export interface MagmaGunungApiDashboard {
  levels: MagmaGunungApiDashboardLevel[];
}

export interface MagmaEarthquakeItem {
  id: string;
  title: string;
  descriptionText: string;
  recommendationText: string;
  localDatetime: string;
  timeZone: string;
  magnitude: number;
  depthKm: number;
  latitude: number;
  longitude: number;
  locationLabel: string;
  nearestCity: string;
  intensityMmi: string | null;
  tsunamiPotential: boolean;
  shareUrl: string | null;
}

export interface MagmaVarReport {
  code: string;
  volcanoName: string;
  volcanoDescription: string | null;
  statusLabel: string;
  elevationMasl: number | null;
  latitude: number | null;
  longitude: number | null;
  noticeNumber: string | null;
  reportDate: string | null;
  author: string | null;
  visualDescription: string | null;
  visualOther: string | null;
  climatologyDescription: string | null;
  seismicDescriptions: string[];
  recommendation: string | null;
  shareUrl: string | null;
}

export interface MagmaVenReport {
  id: string;
  code: string;
  volcanoName: string;
  localDatetime: string;
  timeZone: string;
  isoDatetime: string | null;
  activityLevel: string | null;
  visualDescription: string | null;
  instrumentalDescription: string | null;
  recommendation: string | null;
  reporter: string | null;
  shareUrl: string | null;
}

export interface MagmaVolcanoDetail {
  code: string;
  latestVar: MagmaVarReport | null;
  latestEruption: MagmaVenReport | null;
}

export interface MyLocationVolcanoKrb {
  volcanoName: string;
  krbLevel: number;
  remark: string | null;
}

export interface MyLocationVolcanoAdvisory {
  volcanoName: string | null;
  indga: 0;
  remark: string;
  label: string;
}

export interface MyLocationLandslideExposure {
  level: string;
  description: string | null;
  region: string | null;
  zone: string | null;
}

export interface MyLocationEarthquakeExposure {
  className: string;
  description: string | null;
  krbId: string | null;
}

export interface MyLocationTsunamiExposure {
  level: string;
  region: string | null;
  year: string | number | null;
}

export interface MyLocationExposureResult {
  latitude: number;
  longitude: number;
  province: string | null;
  regency: string | null;
  volcano: MyLocationVolcanoKrb | null;
  volcanoAdvisory: MyLocationVolcanoAdvisory | null;
  landslide: MyLocationLandslideExposure | null;
  earthquake: MyLocationEarthquakeExposure | null;
  tsunami: MyLocationTsunamiExposure | null;
}

export interface CheckedMapLocation {
  lat: number;
  lng: number;
  label?: string | null;
}

export interface NearestVolcanoResult {
  volcano: MagmaVolcanoItem;
  distanceKm: number;
}

export interface NearestEarthquakeResult {
  earthquake: MagmaEarthquakeItem;
  distanceKm: number;
}
