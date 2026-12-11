"use client";

import Link from "next/link";
import {
  FreshnessBadge,
  GeoRiskBadge,
  MagmaLevelBadge,
  SafetyStatusBadge,
} from "@/components/ui/StatusBadges";
import type { MagmaCombinedStatus } from "@/features/monitoring/hooks/useMagmaData";
import { formatTimeWib } from "@/lib/geo/hazardMath";
import { VSI_WMS_CATALOG } from "@/lib/geo/wmsConfig";
import type {
  FamilyCircleRecord,
  FamilyMemberRecord,
  MagmaHazardRecord,
  WmsLayerLoadState,
} from "@/types/cuak";

interface HazardInspectorPanelProps {
  showSimulatedCitizens: boolean;
  selectedMember: FamilyMemberRecord | null;
  selectedHazard: MagmaHazardRecord | null;
  scopedHazards: MagmaHazardRecord[];
  parentFamily: FamilyCircleRecord | null;
  magmaUnavailable: boolean;
  showHazardLayer: boolean;
  showMemberLayer: boolean;
  memberCount: number;
  volcanoCount: number;
  earthquakeCount: number;
  magmaStatus: MagmaCombinedStatus;
  enabledWmsLayers: string[];
  wmsStatusMap: Record<string, WmsLayerLoadState>;
  wmsCheckedAt: string | null;
  onToggleWmsLayer: (layerId: string) => void;
  onRetryWmsLayer: (layerId: string) => void;
  onToggleHazardLayer: (checked: boolean) => void;
  onToggleMemberLayer: (checked: boolean) => void;
  onSelectHazard: (hazardId: string) => void;
}

function getWmsStatusMeta(
  enabled: boolean,
  magmaUnavailable: boolean,
  status: WmsLayerLoadState | undefined
): { label: string; className: string } {
  if (magmaUnavailable || !enabled) {
    return {
      label: magmaUnavailable ? "Dimatikan (Uji Gangguan)" : "Nonaktif",
      className: "border-status-stale/25 bg-status-stale-soft text-status-stale",
    };
  }
  if (status === "ready") {
    return {
      label: "Aktif",
      className: "border-status-safe/25 bg-status-safe-soft text-status-safe",
    };
  }
  if (status === "unavailable") {
    return {
      label: "Tidak Tersedia",
      className: "border-status-warn/35 bg-status-warn-soft text-status-warn",
    };
  }
  return {
    label: "Memuat",
    className: "border-primary-strong/25 bg-primary-soft text-primary-strong",
  };
}

export function HazardInspectorPanel({
  showSimulatedCitizens,
  selectedMember,
  selectedHazard,
  scopedHazards,
  parentFamily,
  magmaUnavailable,
  showHazardLayer,
  showMemberLayer,
  memberCount,
  volcanoCount,
  earthquakeCount,
  magmaStatus,
  enabledWmsLayers,
  wmsStatusMap,
  wmsCheckedAt,
  onToggleWmsLayer,
  onRetryWmsLayer,
  onToggleHazardLayer,
  onToggleMemberLayer,
  onSelectHazard,
}: HazardInspectorPanelProps) {
  return (
    <div className="space-y-4">
      {/* 1. Layer Controls */}
      <section className="rounded-lg border border-border bg-surface p-4">
        <h2 className="text-sm font-bold text-navy">
          Kontrol Layer Peta &amp; WMS VSI
        </h2>
        <p className="mt-1 text-xs text-muted">
          Aktifkan layer WMS geohazard VSI ESDM dan titik pemantauan MAGMA Indonesia.
        </p>

        <div className="mt-3 space-y-2.5">
          {VSI_WMS_CATALOG.map((spec) => {
            const isEnabled = enabledWmsLayers.includes(spec.qualifiedName);
            const status = wmsStatusMap[spec.qualifiedName];
            const badge = getWmsStatusMeta(isEnabled, magmaUnavailable, status);

            return (
              <div
                key={spec.qualifiedName}
                className="rounded-lg border border-border bg-canvas/50 p-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-xs font-semibold text-navy">
                    <input
                      type="checkbox"
                      checked={isEnabled}
                      disabled={magmaUnavailable}
                      onChange={() => onToggleWmsLayer(spec.qualifiedName)}
                      className="h-4 w-4 accent-primary-strong disabled:opacity-50"
                    />
                    <span>VSI WMS: {spec.label}</span>
                  </label>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>

                {isEnabled && !magmaUnavailable && status === "unavailable" ? (
                  <button
                    type="button"
                    onClick={() => onRetryWmsLayer(spec.qualifiedName)}
                    className="mt-2 min-h-11 w-full rounded-lg border border-status-warn/40 bg-surface px-3 text-xs font-semibold text-status-warn hover:border-navy hover:text-navy"
                  >
                    Coba Muat Ulang Layer WMS
                  </button>
                ) : null}
              </div>
            );
          })}

          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-canvas/50 px-3 text-xs font-semibold text-navy">
            <input
              type="checkbox"
              checked={showHazardLayer}
              onChange={(e) => onToggleHazardLayer(e.target.checked)}
              className="h-4 w-4 accent-primary-strong"
            />
            <span>Titik Gunung Api &amp; Gempa MAGMA</span>
          </label>

          {showSimulatedCitizens ? (
            <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-canvas/50 px-3 text-xs font-semibold text-navy">
              <input
                type="checkbox"
                checked={showMemberLayer}
                onChange={(e) => onToggleMemberLayer(e.target.checked)}
                className="h-4 w-4 accent-primary-strong"
              />
              <span>Marker GPS Warga Simulasi ({memberCount})</span>
            </label>
          ) : null}
        </div>
      </section>

      {/* 2. Official Source & Attribution */}
      <section className="rounded-lg border border-border bg-surface p-4">
        <h2 className="text-sm font-bold text-navy">
          Sumber &amp; Atribusi Data Resmi
        </h2>

        <div className="mt-3 space-y-3">
          <div className="rounded-lg border border-border bg-canvas p-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="font-bold text-navy">MAGMA Open API v2 (ESDM)</span>
              <span className="rounded-full border border-border bg-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-navy">
                {magmaStatus.sourceStatus === "live"
                  ? "LIVE"
                  : magmaStatus.sourceStatus === "cached"
                    ? "CACHE"
                    : magmaStatus.sourceStatus.toUpperCase()}
              </span>
            </div>
            <p className="mt-1 text-ink">
              Gunung Api: <span className="font-mono font-semibold">{volcanoCount}</span> titik | Gempa Bumi:{" "}
              <span className="font-mono font-semibold">{earthquakeCount}</span> kejadian
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-muted">
              Pembaruan: {magmaStatus.fetchedAt ? formatTimeWib(magmaStatus.fetchedAt) : "Memuat..."}
            </p>
          </div>

          {VSI_WMS_CATALOG.map((spec) => {
            const isEnabled = enabledWmsLayers.includes(spec.qualifiedName);
            const status = wmsStatusMap[spec.qualifiedName];
            const badge = getWmsStatusMeta(isEnabled, magmaUnavailable, status);

            return (
              <div
                key={spec.qualifiedName}
                className="rounded-lg border border-border bg-canvas p-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="font-bold text-navy">
                    Badan Geologi / VSI ESDM
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-ink">
                  Layer: {spec.qualifiedName}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-muted">
                  Pemeriksaan klien:{" "}
                  {wmsCheckedAt ? formatTimeWib(wmsCheckedAt) : "Menunggu respons tile"}
                </p>
              </div>
            );
          })}

          {showSimulatedCitizens ? (
            <div className="rounded-lg border border-border bg-canvas p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="font-bold text-navy">
                  Zona Rekomendasi Wilayah (Simulasi)
                </span>
                <span className="rounded bg-primary px-1.5 py-0.5 font-mono text-[10px] font-bold text-obsidian">
                  SIMULASI
                </span>
              </div>

              {magmaUnavailable ? (
                <p className="mt-2 font-medium text-status-warn">
                  Layer simulasi dinonaktifkan pada skenario uji gangguan.
                </p>
              ) : selectedHazard ? (
                <div className="mt-2 space-y-2">
                  {scopedHazards.length > 1 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {scopedHazards.map((h) => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => onSelectHazard(h.id)}
                          className={`min-h-9 rounded-md border px-2 py-1 text-[11px] font-semibold ${
                            h.id === selectedHazard.id
                              ? "border-navy bg-navy text-white"
                              : "border-border bg-surface text-navy hover:border-navy"
                          }`}
                        >
                          {h.title.split(" (")[0]}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  <MagmaLevelBadge level={selectedHazard.alertLevel} />
                  <p className="text-sm font-semibold text-navy">
                    {selectedHazard.title}
                  </p>
                  <p className="text-xs text-ink">{selectedHazard.summary}</p>
                  <p className="font-mono text-[11px] text-muted">
                    Sumber: {selectedHazard.sourceLabel}
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-muted">
                  Tidak ada data simulasi untuk wilayah yang dipilih.
                </p>
              )}
            </div>
          ) : null}
        </div>
      </section>

      {/* 3. Selected Simulated Citizen Detail (Only when simulation toggle is ON) */}
      {showSimulatedCitizens ? (
        <section className="rounded-lg border border-border bg-surface p-4">
          <h2 className="text-sm font-bold text-navy">
            Detail Marker Warga Terpilih (Simulasi)
          </h2>
          {selectedMember ? (
            <div className="mt-3 space-y-2.5 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold text-navy">
                  {selectedMember.displayName}
                </p>
                {selectedMember.isSimulated ? (
                  <span className="rounded bg-primary/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-obsidian">
                    SIMULASI
                  </span>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <SafetyStatusBadge status={selectedMember.safetyStatus} />
                <FreshnessBadge freshness={selectedMember.location.freshness} />
                <GeoRiskBadge risk={selectedMember.geoRisk} />
              </div>
              <p className="text-xs text-ink">
                {selectedMember.location.locationLabel}
              </p>
              <p className="font-mono text-xs text-muted">
                GPS:{" "}
                {selectedMember.location.latitude !== null &&
                selectedMember.location.longitude !== null
                  ? `${selectedMember.location.latitude.toFixed(4)}, ${selectedMember.location.longitude.toFixed(4)} (±${selectedMember.location.accuracyMeters ?? "?"}m)`
                  : "Tidak tersedia"}
              </p>
              <p className="font-mono text-xs text-muted">
                Update GPS: {formatTimeWib(selectedMember.location.recordedAt)}
              </p>
              {selectedMember.checkInNote ? (
                <p className="rounded-lg border border-border bg-canvas p-2.5 text-xs text-ink">
                  Catatan check-in: {selectedMember.checkInNote}
                </p>
              ) : null}
              {parentFamily ? (
                <Link
                  href={`/families/${parentFamily.id}`}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-navy hover:border-primary-strong hover:text-primary-strong"
                >
                  Buka Detail {parentFamily.name}
                </Link>
              ) : null}
            </div>
          ) : (
            <p className="mt-2 text-xs text-muted">
              Klik salah satu marker warga simulasi di peta untuk memeriksa detailnya.
            </p>
          )}
        </section>
      ) : null}
    </div>
  );
}
