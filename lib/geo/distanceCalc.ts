import type {
  FamilyMemberRecord,
  LocationFreshness,
  MagmaHazardRecord,
  MemberHazardDistance,
  SafetyStatus,
} from "@/types/cuak";

export const EARTH_RADIUS_KM = 6371;

export interface CalculateDistanceOptions {
  selectedHazardId?: string | null;
  magmaUnavailable?: boolean;
  selectionCenter?: { lat: number; lng: number } | null;
}

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const clampedA = Math.min(1, Math.max(0, a));
  const c = 2 * Math.atan2(Math.sqrt(clampedA), Math.sqrt(1 - clampedA));
  return EARTH_RADIUS_KM * c;
}

export function isValidCoordinatePair(
  lat: number | null | undefined,
  lng: number | null | undefined
): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function formatDistanceKm(km: number): string {
  if (!Number.isFinite(km) || km < 0) {
    return "Tidak tersedia";
  }
  if (km >= 1) {
    return `${km.toFixed(2)} km`;
  }
  return `${Math.round(km * 1000)} m (${km.toFixed(2)} km)`;
}

export function computePointDistanceKm(
  lat1: number | null | undefined,
  lng1: number | null | undefined,
  lat2: number | null | undefined,
  lng2: number | null | undefined
): number | null {
  if (
    !isValidCoordinatePair(lat1, lng1) ||
    !isValidCoordinatePair(lat2, lng2)
  ) {
    return null;
  }
  return haversineDistanceKm(
    lat1 as number,
    lng1 as number,
    lat2 as number,
    lng2 as number
  );
}

function getSafetyWeight(status: SafetyStatus): number {
  if (status === "sos") return 0;
  if (status === "unconfirmed") return 1;
  return 2;
}

function getFreshnessWeight(freshness: LocationFreshness): number {
  if (freshness === "current") return 0;
  if (freshness === "stale") return 1;
  return 2;
}

interface HazardWithDistance {
  hazard: MagmaHazardRecord;
  distanceKm: number;
}

export function calculateMemberHazardDistances(
  members: readonly FamilyMemberRecord[],
  hazards: readonly MagmaHazardRecord[],
  options: CalculateDistanceOptions = {}
): MemberHazardDistance[] {
  const {
    selectedHazardId = null,
    magmaUnavailable = false,
    selectionCenter = null,
  } = options;

  const validSelectionCenter =
    selectionCenter &&
    isValidCoordinatePair(selectionCenter.lat, selectionCenter.lng)
      ? selectionCenter
      : null;

  const validHazards = hazards.filter((h) =>
    isValidCoordinatePair(h.latitude, h.longitude)
  );

  const results: MemberHazardDistance[] = members.map((member) => {
    const memberLat = member.location.latitude;
    const memberLng = member.location.longitude;
    const hasCoordinates =
      isValidCoordinatePair(memberLat, memberLng) &&
      member.location.freshness !== "unavailable";
    const isSimulatedGps = member.isSimulated === true;

    const distanceToSelectionCenterKm =
      hasCoordinates && validSelectionCenter
        ? computePointDistanceKm(
            memberLat,
            memberLng,
            validSelectionCenter.lat,
            validSelectionCenter.lng
          )
        : null;

    if (!magmaUnavailable && hasCoordinates && validHazards.length > 0) {
      const measured: HazardWithDistance[] = validHazards.map((hazard) => ({
        hazard,
        distanceKm: haversineDistanceKm(
          memberLat as number,
          memberLng as number,
          hazard.latitude,
          hazard.longitude
        ),
      }));

      measured.sort((a, b) => {
        if (a.distanceKm !== b.distanceKm) {
          return a.distanceKm - b.distanceKm;
        }
        return a.hazard.id.localeCompare(b.hazard.id, "en");
      });

      const nearest = measured[0];
      const target =
        (selectedHazardId
          ? measured.find((item) => item.hazard.id === selectedHazardId)
          : undefined) ?? nearest;

      const withinRecommendedRadius =
        target.hazard.recommendedRadiusKm !== null
          ? target.distanceKm <= target.hazard.recommendedRadiusKm
          : null;

      return {
        memberId: member.id,
        userId: member.userId,
        displayName: member.displayName,
        safetyStatus: member.safetyStatus,
        freshness: member.location.freshness,
        isSimulatedGps,
        isSimulatedHazard: target.hazard.isSimulated === true,
        hasCoordinates,
        targetHazardId: target.hazard.id,
        targetHazardTitle: target.hazard.title,
        targetHazardUpdatedAt: target.hazard.updatedAt,
        distanceToTargetKm: target.distanceKm,
        withinRecommendedRadius,
        nearestHazardId: nearest.hazard.id,
        nearestHazardTitle: nearest.hazard.title,
        distanceToNearestKm: nearest.distanceKm,
        distanceToSelectionCenterKm,
      };
    }

    return {
      memberId: member.id,
      userId: member.userId,
      displayName: member.displayName,
      safetyStatus: member.safetyStatus,
      freshness: member.location.freshness,
      isSimulatedGps,
      isSimulatedHazard: false,
      hasCoordinates,
      targetHazardId: null,
      targetHazardTitle: null,
      targetHazardUpdatedAt: null,
      distanceToTargetKm: null,
      withinRecommendedRadius: null,
      nearestHazardId: null,
      nearestHazardTitle: null,
      distanceToNearestKm: null,
      distanceToSelectionCenterKm,
    };
  });

  results.sort((a, b) => {
    const aDist = a.distanceToTargetKm ?? a.distanceToNearestKm;
    const bDist = b.distanceToTargetKm ?? b.distanceToNearestKm;
    const aLocated = aDist !== null;
    const bLocated = bDist !== null;

    if (aLocated !== bLocated) {
      return aLocated ? -1 : 1;
    }
    if (aDist !== null && bDist !== null && aDist !== bDist) {
      return aDist - bDist;
    }

    const safetyDiff =
      getSafetyWeight(a.safetyStatus) - getSafetyWeight(b.safetyStatus);
    if (safetyDiff !== 0) {
      return safetyDiff;
    }

    const freshnessDiff =
      getFreshnessWeight(a.freshness) - getFreshnessWeight(b.freshness);
    if (freshnessDiff !== 0) {
      return freshnessDiff;
    }

    return a.memberId.localeCompare(b.memberId, "en");
  });

  return results;
}
