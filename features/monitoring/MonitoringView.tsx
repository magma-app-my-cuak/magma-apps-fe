"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "@/components/ui/StateViews";
import {
  FreshnessBadge,
  GeoRiskBadge,
  MagmaLevelBadge,
  SafetyStatusBadge,
} from "@/components/ui/StatusBadges";
import { useConsole } from "@/features/console/ConsoleContext";
import { SIMULATED_FAMILY_CIRCLES } from "@/lib/data/simulationDataset";
import { formatTimeWib } from "@/lib/geo/hazardMath";

const DynamicHazardMapCanvas = dynamic(
  () =>
    import("@/features/monitoring/HazardMapCanvas").then(
      (mod) => mod.HazardMapCanvas
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-120 w-full animate-pulse rounded-lg border border-border bg-surface p-6 text-sm text-muted">
        Memuat kanvas peta geohazard MAGMA...
      </div>
    ),
  }
);

export function MonitoringView() {
  const {
    filter,
    updateRadiusFilter,
    resetRegionFilter,
    faultMode,
    setFaultMode,
    uniqueFilteredMembers,
    scopedHazards,
    activeRegionLabel,
  } = useConsole();

  const [showHazardLayer, setShowHazardLayer] = useState(true);
  const [showMemberLayer, setShowMemberLayer] = useState(true);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [selectedHazardId, setSelectedHazardId] = useState<string | null>(null);

  if (faultMode === "loading") {
    return (
      <LoadingPanel label="Memuat koordinat warga terakhir dan layer bahaya geologi..." />
    );
  }

  if (faultMode === "error") {
    return (
      <ErrorPanel
        title="Gagal memuat data monitoring lokasi"
        message="Koneksi ke layanan lokasi gagal pada skenario uji. Coba muat ulang untuk kembali ke mode normal."
        onRetry={resetRegionFilter}
      />
    );
  }

  const magmaUnavailable = faultMode === "magma_down";

  const selectedMember =
    uniqueFilteredMembers.find((m) => m.id === selectedMemberId) ??
    uniqueFilteredMembers[0] ??
    null;

  const selectedHazard =
    scopedHazards.find((h) => h.id === selectedHazardId) ??
    scopedHazards[0] ??
    null;

  const parentFamily = selectedMember
    ? SIMULATED_FAMILY_CIRCLES.find((c) =>
        c.memberIds.includes(selectedMember.id)
      )
    : null;

  const unlocatedCount = uniqueFilteredMembers.filter(
    (m) => m.location.latitude === null || m.location.longitude === null
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy">
            Monitoring Peta &amp; Filter Geografis
          </h1>
          <p className="mt-1 text-sm text-muted">
            Wilayah aktif: <span className="font-semibold text-ink">{activeRegionLabel}</span>. Keanggotaan wilayah ditentukan oleh GPS terakhir yang diizinkan, bukan alamat domisili.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              setFaultMode(magmaUnavailable ? "normal" : "magma_down")
            }
            className="min-h-11 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-navy hover:border-primary-strong"
          >
            {magmaUnavailable
              ? "Pulihkan Layer MAGMA (Simulasi)"
              : "Uji Layer MAGMA Gagal"}
          </button>
          <Link
            href="/broadcast"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary-strong px-4 py-2 text-sm font-semibold text-white transition hover:bg-navy"
          >
            Targetkan Broadcast Wilayah Ini
          </Link>
        </div>
      </div>

      {magmaUnavailable ? (
        <div
          role="alert"
          className="rounded-lg border border-status-warn/30 bg-status-warn-soft p-4 text-sm text-status-warn"
        >
          <p className="font-bold">Data bahaya MAGMA tidak tersedia saat ini</p>
          <p className="mt-1 text-xs text-ink">
            Sesuai prosedur MVP, monitoring lokasi warga dan broadcast SMS tetap berjalan normal. Ketiadaan layer bahaya tidak berarti wilayah aman.
          </p>
        </div>
      ) : null}

      {/* Layer Controls & Operator Selection Radius */}
      <section className="rounded-lg border border-border bg-surface p-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-navy">
              <input
                type="checkbox"
                checked={showHazardLayer}
                onChange={(e) => setShowHazardLayer(e.target.checked)}
                className="h-4 w-4 accent-primary-strong"
              />
              <span>Layer Bahaya MAGMA (Simulasi)</span>
            </label>

            <label className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-navy">
              <input
                type="checkbox"
                checked={showMemberLayer}
                onChange={(e) => setShowMemberLayer(e.target.checked)}
                className="h-4 w-4 accent-primary-strong"
              />
              <span>Marker Lokasi Warga ({uniqueFilteredMembers.length})</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-canvas px-3 py-2">
            <label className="inline-flex min-h-9 items-center gap-2 text-xs font-semibold text-navy">
              <input
                type="checkbox"
                checked={filter.useRadiusFilter}
                onChange={(e) =>
                  updateRadiusFilter({ useRadiusFilter: e.target.checked })
                }
                className="h-4 w-4 accent-primary-strong"
              />
              <span>Aktifkan Radius Seleksi Operator</span>
            </label>

            <label htmlFor="operator-radius-km" className="sr-only">
              Radius seleksi dalam kilometer
            </label>
            <input
              id="operator-radius-km"
              type="range"
              min={2}
              max={25}
              step={1}
              disabled={!filter.useRadiusFilter}
              value={filter.radiusKm}
              onChange={(e) =>
                updateRadiusFilter({ radiusKm: Number(e.target.value) })
              }
              className="accent-primary-strong disabled:opacity-50"
            />
            <span className="font-mono text-xs font-bold text-navy">
              {filter.radiusKm} km
            </span>
            <span className="text-[11px] text-muted">
              (Area seleksi, bukan radius bahaya resmi)
            </span>
          </div>
        </div>
      </section>

      {faultMode === "empty" || uniqueFilteredMembers.length === 0 ? (
        <EmptyPanel
          title="Tidak ada marker GPS pada filter geografis ini"
          description="Coba perbesar radius seleksi operator atau reset filter kecamatan/kabupaten."
          actionLabel="Reset Filter"
          onAction={resetRegionFilter}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            <DynamicHazardMapCanvas
              members={uniqueFilteredMembers}
              hazards={scopedHazards}
              filter={filter}
              magmaUnavailable={magmaUnavailable}
              showHazardLayer={showHazardLayer}
              showMemberLayer={showMemberLayer}
              selectedMemberId={selectedMember?.id ?? null}
              selectedHazardId={selectedHazard?.id ?? null}
              onSelectMember={(id) => setSelectedMemberId(id)}
              onSelectHazard={(id) => {
                setSelectedHazardId(id);
                const h = scopedHazards.find((item) => item.id === id);
                if (h && filter.useRadiusFilter) {
                  updateRadiusFilter({
                    radiusCenterLat: h.latitude,
                    radiusCenterLng: h.longitude,
                  });
                }
              }}
            />

            {unlocatedCount > 0 ? (
              <p className="text-xs text-muted">
                Catatan: {unlocatedCount} warga dalam filter wilayah saat ini tidak memiliki koordinat GPS terakhir sehingga tidak muncul di peta dan tidak ditarget otomatis oleh filter lokasi.
              </p>
            ) : null}
          </div>

          {/* Inspector Column */}
          <aside className="space-y-4">
            <section className="rounded-lg border border-border bg-surface p-4">
              <h2 className="text-sm font-bold text-navy">
                Detail Marker Warga Terpilih
              </h2>
              {selectedMember ? (
                <div className="mt-3 space-y-2.5 text-sm">
                  <p className="font-semibold text-navy">
                    {selectedMember.displayName}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <SafetyStatusBadge status={selectedMember.safetyStatus} />
                    <FreshnessBadge
                      freshness={selectedMember.location.freshness}
                    />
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
                  Klik salah satu marker warga di peta untuk memeriksa detailnya.
                </p>
              )}
            </section>

            <section className="rounded-lg border border-border bg-surface p-4">
              <h2 className="text-sm font-bold text-navy">
                Info Layer Geohazard MAGMA
              </h2>
              {magmaUnavailable ? (
                <p className="mt-2 text-xs text-status-warn">
                  Layer bahaya tidak tersedia saat ini.
                </p>
              ) : selectedHazard ? (
                <div className="mt-3 space-y-2">
                  <MagmaLevelBadge level={selectedHazard.alertLevel} />
                  <p className="text-sm font-semibold text-navy">
                    {selectedHazard.title}
                  </p>
                  <p className="text-xs text-ink">{selectedHazard.summary}</p>
                  <p className="font-mono text-[11px] text-muted">
                    Sumber: {selectedHazard.sourceLabel}
                  </p>
                  <p className="font-mono text-[11px] text-muted">
                    Pembaruan: {formatTimeWib(selectedHazard.updatedAt)}
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-xs text-muted">
                  Tidak ada data bahaya untuk wilayah yang dipilih.
                </p>
              )}
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
