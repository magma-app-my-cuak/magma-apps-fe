"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "@/components/ui/StateViews";
import { useConsole } from "@/features/console/ConsoleContext";
import type { MapZoomCommand } from "@/features/monitoring/HazardMapCanvas";
import { MapBasemapSwitcher } from "@/features/monitoring/MapBasemapSwitcher";
import { MapInspectorDrawer } from "@/features/monitoring/MapInspectorDrawer";
import { MapLegendOverlay } from "@/features/monitoring/MapLegendOverlay";
import type { BasemapId } from "@/features/monitoring/mapBasemaps";
import { SIMULATED_FAMILY_CIRCLES } from "@/lib/data/simulationDataset";

const DynamicHazardMapCanvas = dynamic(
  () =>
    import("@/features/monitoring/HazardMapCanvas").then(
      (mod) => mod.HazardMapCanvas
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full animate-pulse items-center justify-center bg-canvas p-6 text-sm text-muted">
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
  const [basemapId, setBasemapId] = useState<BasemapId>("osm");
  const [zoomLevel, setZoomLevel] = useState(11);
  const [zoomCommand, setZoomCommand] = useState<MapZoomCommand | null>(null);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  function dispatchZoom(type: MapZoomCommand["type"]) {
    setZoomCommand((prev) => ({ type, seq: (prev?.seq ?? 0) + 1 }));
  }

  if (faultMode === "loading") {
    return (
      <div className="mx-auto max-w-7xl px-4 py-6 lg:px-6">
        <LoadingPanel label="Memuat koordinat warga terakhir dan layer bahaya geologi..." />
      </div>
    );
  }

  if (faultMode === "error") {
    return (
      <div className="mx-auto max-w-7xl px-4 py-6 lg:px-6">
        <ErrorPanel
          title="Gagal memuat data monitoring lokasi"
          message="Koneksi ke layanan lokasi gagal pada skenario uji. Coba muat ulang untuk kembali ke mode normal."
          onRetry={resetRegionFilter}
        />
      </div>
    );
  }

  const magmaUnavailable = faultMode === "magma_down";
  const isEmpty = faultMode === "empty" || uniqueFilteredMembers.length === 0;

  const selectedMember =
    uniqueFilteredMembers.find((m) => m.id === selectedMemberId) ??
    uniqueFilteredMembers[0] ??
    null;

  const selectedHazard =
    scopedHazards.find((h) => h.id === selectedHazardId) ??
    scopedHazards[0] ??
    null;

  const parentFamily = selectedMember
    ? (SIMULATED_FAMILY_CIRCLES.find((c) =>
        c.memberIds.includes(selectedMember.id)
      ) ?? null)
    : null;

  const unlocatedCount = uniqueFilteredMembers.filter(
    (m) => m.location.latitude === null || m.location.longitude === null
  ).length;

  return (
    <div className="relative h-[calc(100dvh-9rem)] min-h-[540px] w-full overflow-hidden bg-canvas lg:h-[calc(100dvh-4rem)]">
      {/* Full-bleed Leaflet Map Canvas */}
      <DynamicHazardMapCanvas
        members={isEmpty ? [] : uniqueFilteredMembers}
        hazards={scopedHazards}
        filter={filter}
        magmaUnavailable={magmaUnavailable}
        showHazardLayer={showHazardLayer}
        showMemberLayer={showMemberLayer}
        selectedMemberId={selectedMember?.id ?? null}
        selectedHazardId={selectedHazard?.id ?? null}
        basemapId={basemapId}
        zoomCommand={zoomCommand}
        onZoomChange={setZoomLevel}
        onSelectMember={(id) => {
          setSelectedMemberId(id);
          setInspectorOpen(true);
        }}
        onSelectHazard={(id) => {
          setSelectedHazardId(id);
          setInspectorOpen(true);
          const hazard = scopedHazards.find((item) => item.id === id);
          if (hazard && filter.useRadiusFilter) {
            updateRadiusFilter({
              radiusCenterLat: hazard.latitude,
              radiusCenterLng: hazard.longitude,
            });
          }
        }}
      />

      {/* Top Floating HUD */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-start justify-between gap-2">
        {/* Left HUD Bar + Collapsible Layer & Radius Panel */}
        <div className="pointer-events-auto flex max-w-full flex-col items-start gap-2">
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface/95 px-3 py-2 shadow-sm backdrop-blur-xs">
            <span className="rounded-md bg-primary px-2 py-0.5 font-mono text-[11px] font-bold text-obsidian">
              SIMULASI
            </span>
            <div className="min-w-0 pr-1">
              <h1 className="text-sm font-bold leading-tight text-navy">
                Monitoring Peta MAGMA
              </h1>
              <p className="text-[11px] font-medium text-muted">
                {activeRegionLabel} · {uniqueFilteredMembers.length} warga
              </p>
            </div>
            <button
              type="button"
              aria-expanded={controlsOpen}
              onClick={() => setControlsOpen((prev) => !prev)}
              className={`min-h-11 rounded-lg border px-3 text-xs font-semibold transition ${
                controlsOpen
                  ? "border-primary-strong bg-primary-soft text-primary-strong"
                  : "border-border bg-surface text-navy hover:border-navy"
              }`}
            >
              Layer &amp; Radius
            </button>
            <Link
              href="/broadcast"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary-strong px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-navy"
            >
              Broadcast
            </Link>
          </div>

          {controlsOpen ? (
            <section
              aria-label="Kontrol layer dan radius operator"
              className="w-96 max-w-[calc(100vw-1.5rem)] space-y-3 rounded-lg border border-border bg-surface/95 p-4 shadow-sm backdrop-blur-xs"
            >
              <div className="flex flex-col gap-2">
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

              <div className="space-y-2 rounded-lg border border-border bg-canvas p-3">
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

                <div className="flex items-center gap-3">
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
                    className="flex-1 accent-primary-strong disabled:opacity-50"
                  />
                  <span className="font-mono text-xs font-bold text-navy">
                    {filter.radiusKm} km
                  </span>
                </div>
                <p className="text-[11px] text-muted">
                  (Area seleksi, bukan radius bahaya resmi)
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setFaultMode(magmaUnavailable ? "normal" : "magma_down")
                }
                className="min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-navy transition hover:border-primary-strong"
              >
                {magmaUnavailable
                  ? "Pulihkan Layer MAGMA (Simulasi)"
                  : "Uji Layer MAGMA Gagal"}
              </button>
            </section>
          ) : null}

          {magmaUnavailable ? (
            <div
              role="alert"
              className="max-w-md rounded-lg border border-status-warn/30 bg-status-warn-soft p-3 text-xs text-status-warn shadow-sm"
            >
              <p className="font-bold">
                Data bahaya MAGMA tidak tersedia saat ini
              </p>
              <p className="mt-1 text-ink">
                Sesuai prosedur MVP, monitoring lokasi warga dan broadcast SMS tetap berjalan normal. Ketiadaan layer bahaya tidak berarti wilayah aman.
              </p>
            </div>
          ) : null}
        </div>

        {/* Right Zoom Toolbar + Collapsible Inspector Drawer */}
        <div className="pointer-events-auto flex max-w-full flex-col items-end gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-border bg-surface/95 p-1.5 shadow-sm backdrop-blur-xs">
            <button
              type="button"
              onClick={() => dispatchZoom("out")}
              aria-label="Perkecil peta"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border bg-surface text-sm font-bold text-navy hover:border-navy"
            >
              -
            </button>
            <span
              aria-label={`Tingkat zoom ${zoomLevel}`}
              className="min-w-12 text-center font-mono text-xs font-semibold text-ink"
            >
              Z{zoomLevel}
            </span>
            <button
              type="button"
              onClick={() => dispatchZoom("in")}
              aria-label="Perbesar peta"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border bg-surface text-sm font-bold text-navy hover:border-navy"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => dispatchZoom("reset")}
              className="min-h-11 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-navy hover:border-navy"
            >
              Reset
            </button>
            <button
              type="button"
              aria-expanded={inspectorOpen}
              onClick={() => setInspectorOpen((prev) => !prev)}
              className={`min-h-11 rounded-lg border px-3 text-xs font-semibold transition ${
                inspectorOpen
                  ? "border-primary-strong bg-primary-soft text-primary-strong"
                  : "border-border bg-surface text-navy hover:border-navy"
              }`}
            >
              Detail
            </button>
          </div>

          {inspectorOpen ? (
            <MapInspectorDrawer
              selectedMember={selectedMember}
              parentFamily={parentFamily}
              selectedHazard={selectedHazard}
              magmaUnavailable={magmaUnavailable}
              onClose={() => setInspectorOpen(false)}
            />
          ) : null}
        </div>
      </div>

      {/* Bottom Floating Legend + Basemap Switcher */}
      <div className="pointer-events-none absolute inset-x-3 bottom-7 z-20 flex flex-wrap items-end justify-between gap-2">
        <MapLegendOverlay unlocatedCount={unlocatedCount} />
        <MapBasemapSwitcher value={basemapId} onChange={setBasemapId} />
      </div>

      {/* Empty Filter Overlay */}
      {isEmpty ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-4">
          <div className="pointer-events-auto max-w-md shadow-sm">
            <EmptyPanel
              title="Tidak ada marker GPS pada filter geografis ini"
              description="Coba perbesar radius seleksi operator atau reset filter kecamatan/kabupaten."
              actionLabel="Reset Filter"
              onAction={resetRegionFilter}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
