"use client";

import Link from "next/link";
import {
  FreshnessBadge,
  MagmaLevelBadge,
  SafetyStatusBadge,
} from "@/components/ui/StatusBadges";
import type { MagmaCombinedStatus } from "@/features/monitoring/hooks/useMagmaData";
import { formatDistanceKm } from "@/lib/geo/distanceCalc";
import { formatTimeWib } from "@/lib/geo/hazardMath";
import type {
  FamilyCircleRecord,
  FamilyMemberRecord,
  MemberHazardDistance,
  WmsLayerLoadState,
} from "@/types/cuak";
import type {
  MagmaEarthquakeItem,
  MagmaVolcanoDetail,
  MagmaVolcanoItem,
} from "@/types/magma";

interface OverviewMapLayerSummaryProps {
  magmaUnavailable: boolean;
  wmsStatus: WmsLayerLoadState;
  wmsCheckedAt: string | null;
  volcanoCount: number;
  earthquakeCount: number;
  combinedStatus: MagmaCombinedStatus;
  selectedVolcano: MagmaVolcanoItem | null;
  selectedEarthquake: MagmaEarthquakeItem | null;
  volcanoDetail: MagmaVolcanoDetail | null;
  volcanoDetailLoading: boolean;
  showSimulatedCitizens: boolean;
  selectedMember: FamilyMemberRecord | null;
  selectedDistance: MemberHazardDistance | null;
  parentFamily: FamilyCircleRecord | null;
}

export function OverviewMapLayerSummary({
  magmaUnavailable,
  wmsStatus,
  wmsCheckedAt,
  volcanoCount,
  earthquakeCount,
  combinedStatus,
  selectedVolcano,
  selectedEarthquake,
  volcanoDetail,
  volcanoDetailLoading,
  showSimulatedCitizens,
  selectedMember,
  selectedDistance,
  parentFamily,
}: OverviewMapLayerSummaryProps) {
  const wmsBadgeText = magmaUnavailable
    ? "Dimatikan (Uji Gangguan)"
    : wmsStatus === "ready"
      ? "Aktif"
      : wmsStatus === "unavailable"
        ? "Tidak Tersedia"
        : "Memuat";

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-border bg-canvas p-3 text-xs">
        <p className="font-bold text-navy">Sumber &amp; Status Layer Peta</p>
        <p className="mt-1 text-ink">
          WMS:{" "}
          <span className="font-mono font-semibold">
            Badan Geologi / VSI ESDM — pmbgi:krb_tsunami_indonesia
          </span>{" "}
          <span className="font-semibold text-navy">({wmsBadgeText})</span>
        </p>
        <p className="mt-0.5 font-mono text-[11px] text-muted">
          Cek klien WMS:{" "}
          {wmsCheckedAt ? formatTimeWib(wmsCheckedAt) : "Menunggu respons tile"}
        </p>
        <p className="mt-1.5 text-ink">
          MAGMA Open API v2:{" "}
          <span className="font-mono font-semibold">{volcanoCount}</span> gunung api
          {" | "}
          <span className="font-mono font-semibold">{earthquakeCount}</span> gempa bumi
          {combinedStatus.fetchedAt ? (
            <span className="font-mono text-[11px] text-muted">
              {" "}
              ({formatTimeWib(combinedStatus.fetchedAt)})
            </span>
          ) : null}
        </p>

        {selectedVolcano ? (
          <div className="mt-2.5 rounded-lg border border-border bg-surface p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-navy">
                G. {selectedVolcano.name} ({selectedVolcano.code})
              </span>
              <MagmaLevelBadge level={selectedVolcano.alertLevel} />
            </div>
            <p className="mt-1 text-ink">
              {selectedVolcano.regency}, {selectedVolcano.province} (
              {selectedVolcano.elevationMasl} mdpl)
            </p>
            {volcanoDetailLoading ? (
              <p className="mt-1 text-[11px] text-muted">
                Memuat laporan VAR/VEN terbaru...
              </p>
            ) : volcanoDetail?.code === selectedVolcano.code &&
              volcanoDetail.latestVar?.recommendation ? (
              <p className="mt-1 line-clamp-3 text-[11px] text-ink">
                Rekomendasi VAR: {volcanoDetail.latestVar.recommendation}
              </p>
            ) : null}
          </div>
        ) : selectedEarthquake ? (
          <div className="mt-2.5 rounded-lg border border-border bg-surface p-2.5">
            <p className="font-bold text-navy">
              Gempa M{selectedEarthquake.magnitude.toFixed(1)} (
              {selectedEarthquake.depthKm} km)
            </p>
            <p className="mt-0.5 text-ink">
              {selectedEarthquake.locationLabel || selectedEarthquake.title}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-muted">
              {selectedEarthquake.localDatetime} {selectedEarthquake.timeZone} •{" "}
              {selectedEarthquake.tsunamiPotential
                ? "Berpotensi Tsunami"
                : "Tidak Berpotensi Tsunami"}
            </p>
          </div>
        ) : (
          <p className="mt-2 text-muted">
            Klik titik gunung api, episenter gempa, atau sembarang lokasi di peta Indonesia untuk melihat detail paparan.
          </p>
        )}
      </div>

      {showSimulatedCitizens && selectedMember ? (
        <div className="rounded-lg border border-border bg-canvas p-3 text-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold text-navy">
                  {selectedMember.displayName}
                </span>
                <span className="rounded bg-primary px-1.5 py-0.5 font-mono text-[10px] font-bold text-obsidian">
                  SIMULASI
                </span>
                <SafetyStatusBadge status={selectedMember.safetyStatus} />
                <FreshnessBadge freshness={selectedMember.location.freshness} />
              </div>
              <p className="text-ink">
                {magmaUnavailable
                  ? "Jarak ke titik bahaya simulasi tidak tersedia"
                  : selectedDistance?.distanceToTargetKm !== null &&
                      selectedDistance?.distanceToTargetKm !== undefined
                    ? `Jarak ke ${selectedDistance.targetHazardTitle?.split(" (")[0] ?? "MAGMA"}: ${formatDistanceKm(selectedDistance.distanceToTargetKm)} (SIMULASI)`
                    : "Tidak dapat dihitung (GPS tidak tersedia)"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {parentFamily ? (
                <Link
                  href={`/families/${parentFamily.id}`}
                  className="inline-flex min-h-11 items-center rounded-lg border border-border bg-surface px-3 font-semibold text-navy hover:border-primary-strong"
                >
                  Detail Keluarga
                </Link>
              ) : null}
              <Link
                href="/monitoring"
                className="inline-flex min-h-11 items-center rounded-lg border border-border bg-surface px-3 font-semibold text-navy hover:border-primary-strong"
              >
                Inspeksi Peta
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
