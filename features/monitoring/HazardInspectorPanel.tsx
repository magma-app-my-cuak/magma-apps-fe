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
import type { MagmaEarthquakeItem } from "@/types/magma";

interface HazardInspectorPanelProps {
  selectedMember: FamilyMemberRecord | null;
  selectedEarthquake: MagmaEarthquakeItem | null;
  selectedHazard: MagmaHazardRecord | null;
  scopedHazards: MagmaHazardRecord[];
  parentFamily: FamilyCircleRecord | null;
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
  onClearEarthquake?: () => void;
}

function getSafeHttpsUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function getWmsStatusMeta(enabled: boolean, status: WmsLayerLoadState | undefined): { label: string; className: string } {
  if (!enabled) return { label: "Nonaktif", className: "border-status-stale/25 bg-status-stale-soft text-status-stale" };
  if (status === "ready") return { label: "Aktif", className: "border-status-safe/25 bg-status-safe-soft text-status-safe" };
  if (status === "unavailable") return { label: "Tidak Tersedia", className: "border-status-warn/35 bg-status-warn-soft text-status-warn" };
  return { label: "Memuat", className: "border-primary-strong/25 bg-primary-soft text-primary-strong" };
}

export function HazardInspectorPanel({
  selectedMember,
  selectedEarthquake,
  selectedHazard,
  scopedHazards,
  parentFamily,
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
  onClearEarthquake,
}: HazardInspectorPanelProps) {
  const eqShareUrl = getSafeHttpsUrl(selectedEarthquake?.shareUrl);

  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-border bg-surface p-4">
        <h2 className="text-sm font-bold text-navy">
          Kontrol Layer Peta &amp; WMS VSI
        </h2>
        <p className="mt-1 text-xs text-muted">
          Aktifkan layer WMS geohazard VSI ESDM, titik resmi MAGMA Indonesia, dan marker warga.
        </p>

        <div className="mt-3 space-y-2.5">
          {VSI_WMS_CATALOG.map((spec) => {
            const isEnabled = enabledWmsLayers.includes(spec.qualifiedName);
            const status = wmsStatusMap[spec.qualifiedName];
            const badge = getWmsStatusMeta(isEnabled, status);

            return (
              <div
                key={spec.qualifiedName}
                className="rounded-lg border border-border bg-canvas/50 p-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs font-semibold text-navy">
                    <input
                      type="checkbox"
                      checked={isEnabled}
                      onChange={() => onToggleWmsLayer(spec.qualifiedName)}
                      className="h-4 w-4 accent-primary-strong"
                    />
                    <span>VSI WMS: {spec.label}</span>
                  </label>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>

                {isEnabled && status === "unavailable" ? (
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

          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-canvas/50 px-3 text-xs font-semibold text-navy">
            <input
              type="checkbox"
              checked={showMemberLayer}
              onChange={(e) => onToggleMemberLayer(e.target.checked)}
              className="h-4 w-4 accent-primary-strong"
            />
            <span>Marker GPS Warga ({memberCount})</span>
          </label>
        </div>
      </section>

      {selectedEarthquake ? (
        <section
          aria-label="Detail gempabumi MAGMA terpilih"
          className="rounded-lg border border-border bg-surface p-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-navy">
                Detail Gempabumi MAGMA
              </h2>
              <p className="mt-0.5 font-mono text-xs font-bold text-primary-strong">
                M{selectedEarthquake.magnitude.toFixed(1)} | Kedalaman{" "}
                {selectedEarthquake.depthKm} km
              </p>
            </div>
            {onClearEarthquake ? (
              <button
                type="button"
                onClick={onClearEarthquake}
                className="min-h-11 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-navy hover:border-navy"
              >
                Tutup
              </button>
            ) : null}
          </div>

          <div className="mt-2.5 space-y-2 text-xs">
            <span
              className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                selectedEarthquake.tsunamiPotential
                  ? "border-status-sos/30 bg-status-sos-soft text-status-sos"
                  : "border-status-safe/30 bg-status-safe-soft text-status-safe"
              }`}
            >
              {selectedEarthquake.tsunamiPotential ? "Berpotensi Tsunami" : "Tidak Berpotensi Tsunami"}
            </span>
            <p className="font-semibold text-navy">{selectedEarthquake.locationLabel || selectedEarthquake.title}</p>
            <p className="font-mono text-[11px] text-muted">
              Waktu: {selectedEarthquake.localDatetime} {selectedEarthquake.timeZone}
              {selectedEarthquake.intensityMmi ? ` | ${selectedEarthquake.intensityMmi}` : ""}
            </p>
            {selectedEarthquake.nearestCity ? <p className="text-ink">Kota terdekat: {selectedEarthquake.nearestCity}</p> : null}
            {selectedEarthquake.descriptionText ? <p className="leading-relaxed text-ink">{selectedEarthquake.descriptionText}</p> : null}
            {selectedEarthquake.recommendationText ? (
              <div className="rounded-lg border border-primary-strong/20 bg-primary-soft/60 p-2.5">
                <p className="font-semibold text-primary-strong">Rekomendasi Resmi</p>
                <p className="mt-0.5 leading-relaxed text-ink">{selectedEarthquake.recommendationText}</p>
              </div>
            ) : null}
            {eqShareUrl ? (
              <a
                href={eqShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center font-semibold text-primary-strong underline hover:text-navy"
              >
                Buka Laporan Gempa Resmi di MAGMA Indonesia
              </a>
            ) : null}
          </div>
        </section>
      ) : null}

      <section className="rounded-lg border border-border bg-surface p-4">
        <h2 className="text-sm font-bold text-navy">Detail Marker Warga Terpilih</h2>
        {selectedMember ? (
          <div className="mt-3 space-y-2.5 text-sm">
            <p className="font-semibold text-navy">{selectedMember.displayName}</p>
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
            Klik salah satu marker warga di peta atau pilih dari daftar jarak untuk memeriksa detail keselamatan dan tautan keluarganya.
          </p>
        )}
      </section>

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
            const badge = getWmsStatusMeta(isEnabled, status);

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

          {volcanoCount === 0 && selectedHazard ? (
            <div className="rounded-lg border border-border bg-canvas p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="font-bold text-navy">
                  Referensi Jarak Lokal (Fallback)
                </span>
                <span className="rounded border border-status-stale/30 bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-status-stale">
                  Non-Resmi
                </span>
              </div>
              <p className="mt-1 text-[11px] text-muted">
                Ditampilkan sementara karena titik gunung api MAGMA belum termuat. Bukan zona bahaya resmi MAGMA.
              </p>

              {scopedHazards.length > 1 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {scopedHazards.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => onSelectHazard(h.id)}
                      className={`min-h-11 rounded-md border px-3 py-1 text-[11px] font-semibold ${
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

              <div className="mt-2 space-y-1.5">
                <MagmaLevelBadge level={selectedHazard.alertLevel} />
                <p className="text-sm font-semibold text-navy">
                  {selectedHazard.title}
                </p>
                <p className="text-xs text-ink">{selectedHazard.summary}</p>
                <p className="font-mono text-[11px] text-muted">
                  Sumber: {selectedHazard.sourceLabel}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
