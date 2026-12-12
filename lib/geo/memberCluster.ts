import { isValidCoordinatePair } from "@/lib/geo/distanceCalc";
import type { FamilyMemberRecord, SafetyStatus } from "@/types/cuak";

export const LOW_ZOOM_CLUSTER_THRESHOLD = 8;

export interface MemberCluster {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  members: FamilyMemberRecord[];
  totalCount: number;
  sosCount: number;
  unconfirmedCount: number;
  safeCount: number;
  staleCount: number;
  dominantStatus: SafetyStatus;
}

export interface ClusteredMemberResult {
  clusters: MemberCluster[];
  individuals: FamilyMemberRecord[];
}

export function shouldClusterAtZoom(zoomLevel: number): boolean {
  return Number.isFinite(zoomLevel) && zoomLevel <= LOW_ZOOM_CLUSTER_THRESHOLD;
}

function formatRegionBucketLabel(bucketKey: string): string {
  if (bucketKey.startsWith("kab-")) {
    const raw = bucketKey.slice(4);
    return `Kab. ${raw.charAt(0).toUpperCase()}${raw.slice(1)}`;
  }
  if (bucketKey.startsWith("kec-")) {
    const raw = bucketKey.slice(4);
    return `Kec. ${raw.charAt(0).toUpperCase()}${raw.slice(1)}`;
  }
  return "Klaster Wilayah";
}

function resolveBucketKey(
  member: FamilyMemberRecord,
  zoomLevel: number
): string {
  const lat = member.location.latitude as number;
  const lng = member.location.longitude as number;
  const gridKey = `grid-${Math.round(lat * 4) / 4}_${Math.round(lng * 4) / 4}`;

  if (zoomLevel <= 7) {
    return (
      member.location.kabupatenId ??
      member.location.kecamatanId ??
      gridKey
    );
  }
  return (
    member.location.kecamatanId ??
    member.location.kabupatenId ??
    gridKey
  );
}

function getDominantClusterStatus(
  sosCount: number,
  unconfirmedCount: number
): SafetyStatus {
  if (sosCount > 0) return "sos";
  if (unconfirmedCount > 0) return "unconfirmed";
  return "safe";
}

export function clusterMembersForZoom(
  members: readonly FamilyMemberRecord[],
  zoomLevel: number
): ClusteredMemberResult {
  const located = members.filter(
    (m) =>
      m.location.freshness !== "unavailable" &&
      isValidCoordinatePair(m.location.latitude, m.location.longitude)
  );

  if (!shouldClusterAtZoom(zoomLevel)) {
    return { clusters: [], individuals: located };
  }

  const buckets = new Map<string, FamilyMemberRecord[]>();
  for (const member of located) {
    const key = resolveBucketKey(member, zoomLevel);
    const existing = buckets.get(key);
    if (existing) {
      existing.push(member);
    } else {
      buckets.set(key, [member]);
    }
  }

  const clusters: MemberCluster[] = [];
  for (const [key, bucketMembers] of buckets.entries()) {
    let latSum = 0;
    let lngSum = 0;
    let sosCount = 0;
    let unconfirmedCount = 0;
    let safeCount = 0;
    let staleCount = 0;

    for (const m of bucketMembers) {
      latSum += m.location.latitude as number;
      lngSum += m.location.longitude as number;
      if (m.safetyStatus === "sos") sosCount += 1;
      else if (m.safetyStatus === "unconfirmed") unconfirmedCount += 1;
      else safeCount += 1;
      if (m.location.freshness !== "current") staleCount += 1;
    }

    const totalCount = bucketMembers.length;
    clusters.push({
      id: `cluster-${key}`,
      label: formatRegionBucketLabel(key),
      latitude: latSum / totalCount,
      longitude: lngSum / totalCount,
      members: bucketMembers,
      totalCount,
      sosCount,
      unconfirmedCount,
      safeCount,
      staleCount,
      dominantStatus: getDominantClusterStatus(sosCount, unconfirmedCount),
    });
  }

  return { clusters, individuals: [] };
}
