"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { ErrorPanel, LoadingPanel } from "@/components/ui/StateViews";
import { useConsole } from "@/features/console/ConsoleContext";
import { DistancePanel } from "@/features/monitoring/DistancePanel";
import { HazardInspectorPanel } from "@/features/monitoring/HazardInspectorPanel";
import { MonitoringStatusBanners } from "@/features/monitoring/MonitoringStatusBanners";
import { MyLocationPanel } from "@/features/monitoring/MyLocationPanel";
import { VolcanoDetailCard } from "@/features/monitoring/VolcanoDetailCard";
import { useMagmaData } from "@/features/monitoring/hooks/useMagmaData";
import { useMyLocationCheck } from "@/features/monitoring/hooks/useMyLocationCheck";
import { SIMULATED_FAMILY_CIRCLES } from "@/lib/data/simulationDataset";
import {
  calculateMemberHazardDistances,
  formatDistanceKm,
  isValidCoordinatePair,
} from "@/lib/geo/distanceCalc";
import { VSI_WMS_CATALOG } from "@/lib/geo/wmsConfig";
import type { WmsLayerLoadState } from "@/types/cuak";

const DynamicHazardMapCanvas = dynamic(
  () => import("@/features/monitoring/HazardMapCanvas").then((mod) => mod.HazardMapCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="h-112 w-full animate-pulse rounded-lg border border-border bg-surface p-6 text-sm text-muted">
        Memuat kanvas peta CARTO Positron &amp; layer geohazard VSI...
      </div>
    ),
  }
);

const DEFAULT_WMS_LAYERS = VSI_WMS_CATALOG.filter((l) => l.defaultEnabled).map((l) => l.qualifiedName);

export function MonitoringView() {
  const {
    filter,
    updateRadiusFilter,
    resetRegionFilter,
    faultMode,
    setFaultMode,
    uniqueFilteredMembers,
    scopedHazards,
  } = useConsole();

  const magma = useMagmaData();
  const locationCheck = useMyLocationCheck();

  const [showSimulatedCitizens, setShowSimulatedCitizens] = useState(false);
  const [showHazardLayer, setShowHazardLayer] = useState(true);
  const [showMemberLayer, setShowMemberLayer] = useState(true);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [selectedHazardId, setSelectedHazardId] = useState<string | null>(null);
  const [enabledWmsLayers, setEnabledWmsLayers] = useState<string[]>(DEFAULT_WMS_LAYERS);
  const [wmsStatusMap, setWmsStatusMap] = useState<Record<string, WmsLayerLoadState>>({});
  const [wmsCheckedAt, setWmsCheckedAt] = useState<string | null>(null);
  const [basemapError, setBasemapError] = useState(false);

  const handleToggleSimulatedCitizens = useCallback((checked: boolean) => {
    setShowSimulatedCitizens(checked);
    if (!checked) setSelectedMemberId(null);
  }, []);

  const handleWmsStatusChange = useCallback((layerId: string, state: WmsLayerLoadState) => {
    setWmsStatusMap((prev) => ({ ...prev, [layerId]: state }));
    setWmsCheckedAt(new Date().toISOString());
  }, []);

  const handleToggleWmsLayer = useCallback((layerId: string) => {
    setEnabledWmsLayers((prev) =>
      prev.includes(layerId) ? prev.filter((id) => id !== layerId) : [...prev, layerId]
    );
  }, []);

  const handleRetryWmsLayer = useCallback((layerId: string) => {
    setEnabledWmsLayers((prev) => prev.filter((id) => id !== layerId));
    setWmsStatusMap((prev) => ({ ...prev, [layerId]: "loading" }));
    setWmsCheckedAt(new Date().toISOString());
    setTimeout(() => {
      setEnabledWmsLayers((prev) => (prev.includes(layerId) ? prev : [...prev, layerId]));
    }, 0);
  }, []);

  const magmaUnavailable = faultMode === "magma_down";
  const selectedHazard = scopedHazards.find((h) => h.id === selectedHazardId) ?? scopedHazards[0] ?? null;

  const memberDistances = useMemo(
    () =>
      showSimulatedCitizens
        ? calculateMemberHazardDistances(uniqueFilteredMembers, scopedHazards, {
            selectedHazardId: selectedHazard?.id ?? null,
            magmaUnavailable,
            selectionCenter: filter.useRadiusFilter
              ? { lat: filter.radiusCenterLat, lng: filter.radiusCenterLng }
              : null,
          })
        : [],
    [
      showSimulatedCitizens,
      uniqueFilteredMembers,
      scopedHazards,
      selectedHazard?.id,
      magmaUnavailable,
      filter.useRadiusFilter,
      filter.radiusCenterLat,
      filter.radiusCenterLng,
    ]
  );

  const selectedMember = useMemo(() => {
    if (!showSimulatedCitizens) return null;
    return uniqueFilteredMembers.find((m) => m.id === selectedMemberId) ?? null;
  }, [showSimulatedCitizens, uniqueFilteredMembers, selectedMemberId]);

  const distanceLine = useMemo(() => {
    if (!showSimulatedCitizens || magmaUnavailable || !selectedMember) return null;
    const activeRow = memberDistances.find((row) => row.memberId === selectedMember.id) ?? null;
    if (!activeRow || !activeRow.hasCoordinates || activeRow.distanceToTargetKm === null) return null;

    const hazardObj = scopedHazards.find((h) => h.id === activeRow.targetHazardId);
    if (
      !hazardObj ||
      !isValidCoordinatePair(selectedMember.location.latitude, selectedMember.location.longitude) ||
      !isValidCoordinatePair(hazardObj.latitude, hazardObj.longitude)
    ) {
      return null;
    }

    return {
      fromLat: selectedMember.location.latitude as number,
      fromLng: selectedMember.location.longitude as number,
      toLat: hazardObj.latitude,
      toLng: hazardObj.longitude,
      label: `${formatDistanceKm(activeRow.distanceToTargetKm)} (SIMULASI)`,
    };
  }, [showSimulatedCitizens, magmaUnavailable, memberDistances, selectedMember, scopedHazards]);

  const selectedVolcano = useMemo(
    () =>
      magma.selectedVolcanoCode
        ? (magma.volcanoes.find((v) => v.code === magma.selectedVolcanoCode) ?? null)
        : null,
    [magma.volcanoes, magma.selectedVolcanoCode]
  );

  if (faultMode === "loading") {
    return <LoadingPanel label="Memuat data peta MAGMA Indonesia dan layer geohazard..." />;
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

  const hasUnavailableWms =
    !magmaUnavailable && enabledWmsLayers.some((id) => wmsStatusMap[id] === "unavailable");

  const parentFamily = selectedMember
    ? (SIMULATED_FAMILY_CIRCLES.find((c) => c.memberIds.includes(selectedMember.id)) ?? null)
    : null;

  const unlocatedCount = uniqueFilteredMembers.filter(
    (m) => m.location.latitude === null || m.location.longitude === null || m.location.freshness === "unavailable"
  ).length;

  const dashboardLevels = magma.gunungApiDashboard?.levels ?? magma.statusDate?.levels ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy">
            Monitoring Peta MAGMA Indonesia &amp; Cek Lokasi
          </h1>
          <p className="mt-1 text-sm text-muted">
            Data gunung api dan gempabumi resmi MAGMA Open API v2, layer WMS VSI ESDM, basemap CARTO Positron, dan cek paparan lokasi geohazard.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-semibold text-navy hover:border-navy">
            <input
              type="checkbox"
              role="switch"
              aria-checked={showSimulatedCitizens}
              checked={showSimulatedCitizens}
              onChange={(e) => handleToggleSimulatedCitizens(e.target.checked)}
              className="h-4 w-4 accent-primary-strong"
            />
            <span>Tampilkan Contoh Warga (Simulasi)</span>
          </label>

          <button
            type="button"
            onClick={magma.refresh}
            disabled={magma.isRefreshing}
            className="min-h-11 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-navy hover:border-primary-strong disabled:opacity-60"
          >
            {magma.isRefreshing ? "Menyegarkan..." : "Segarkan Data MAGMA"}
          </button>

          {showSimulatedCitizens ? (
            <>
              <button
                type="button"
                onClick={() => setFaultMode(magmaUnavailable ? "normal" : "magma_down")}
                className="min-h-11 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-navy hover:border-primary-strong"
              >
                {magmaUnavailable ? "Pulihkan Layer (Simulasi)" : "Uji Layer Gagal"}
              </button>
              <Link
                href="/broadcast"
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary-strong px-4 py-2 text-xs font-semibold text-white transition hover:bg-navy"
              >
                Targetkan Broadcast Wilayah Ini
              </Link>
            </>
          ) : null}
        </div>
      </div>

      <MonitoringStatusBanners
        magmaStatus={magma.combinedStatus}
        isRefreshing={magma.isRefreshing}
        onRefreshMagma={magma.refresh}
        magmaUnavailable={magmaUnavailable}
        hasUnavailableWms={hasUnavailableWms}
        enabledWmsLayers={enabledWmsLayers}
        wmsStatusMap={wmsStatusMap}
        onRetryWmsLayer={handleRetryWmsLayer}
        basemapError={basemapError}
        dashboardLevels={dashboardLevels}
        latestEarthquake={magma.latestEarthquake}
        showSimulatedCitizens={showSimulatedCitizens}
        filter={filter}
        uniqueFilteredCount={uniqueFilteredMembers.length}
        onUpdateRadiusFilter={updateRadiusFilter}
        onResetRegionFilter={resetRegionFilter}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <DynamicHazardMapCanvas
            members={uniqueFilteredMembers}
            hazards={scopedHazards}
            filter={filter}
            magmaUnavailable={magmaUnavailable}
            showHazardLayer={showHazardLayer}
            showMemberLayer={showMemberLayer}
            enabledWmsLayers={enabledWmsLayers}
            selectedMemberId={selectedMember?.id ?? null}
            selectedHazardId={selectedHazard?.id ?? null}
            volcanoes={magma.volcanoes}
            earthquakes={magma.earthquakes}
            selectedVolcanoCode={magma.selectedVolcanoCode}
            selectedEarthquakeId={magma.selectedEarthquakeId}
            checkedLocation={locationCheck.checkedLocation}
            showSimulatedCitizens={showSimulatedCitizens}
            distanceLine={distanceLine}
            heightClassName="h-112"
            onWmsStatusChange={handleWmsStatusChange}
            onBasemapError={setBasemapError}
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
            onSelectVolcano={(code) => {
              void magma.loadVolcanoDetail(code);
            }}
            onSelectEarthquake={(id) => magma.setSelectedEarthquakeId(id)}
            onMapClick={(lat, lng) => {
              void locationCheck.checkCoordinates(lat, lng);
            }}
          />

          {showSimulatedCitizens && unlocatedCount > 0 ? (
            <p className="text-xs text-muted">
              Catatan (Simulasi): {unlocatedCount} warga dalam filter wilayah saat ini tidak memiliki koordinat GPS terakhir sehingga tidak muncul di peta.
            </p>
          ) : null}

          {showSimulatedCitizens ? (
            <DistancePanel
              distances={memberDistances}
              selectedMemberId={selectedMember?.id ?? null}
              selectedHazard={selectedHazard}
              magmaUnavailable={magmaUnavailable}
              useRadiusFilter={filter.useRadiusFilter}
              onSelectMember={(id) => setSelectedMemberId(id)}
            />
          ) : null}
        </div>

        <aside className="space-y-4">
          <MyLocationPanel
            checkedLocation={locationCheck.checkedLocation}
            exposure={locationCheck.exposure}
            statusMeta={locationCheck.statusMeta}
            isChecking={locationCheck.isChecking}
            isLocating={locationCheck.isLocating}
            outOfBoundsError={locationCheck.outOfBoundsError}
            geolocationError={locationCheck.geolocationError}
            volcanoes={magma.volcanoes}
            earthquakes={magma.earthquakes}
            magmaLoading={magma.isLoading}
            volcanoFeedStatus={magma.metaMap.volcanoes.sourceStatus}
            earthquakeFeedStatus={magma.metaMap.earthquakes.sourceStatus}
            onRequestGeolocation={locationCheck.requestBrowserGeolocation}
            onClear={locationCheck.clearLocationCheck}
            onSelectVolcano={(code) => {
              void magma.loadVolcanoDetail(code);
            }}
          />

          <VolcanoDetailCard
            selectedVolcano={selectedVolcano}
            detail={magma.volcanoDetail}
            loading={magma.volcanoDetailLoading}
            meta={magma.volcanoDetailMeta}
            onRetry={(code) => {
              void magma.loadVolcanoDetail(code, { force: true });
            }}
          />

          <HazardInspectorPanel
            showSimulatedCitizens={showSimulatedCitizens}
            selectedMember={selectedMember}
            selectedHazard={selectedHazard}
            scopedHazards={scopedHazards}
            parentFamily={parentFamily}
            magmaUnavailable={magmaUnavailable}
            showHazardLayer={showHazardLayer}
            showMemberLayer={showMemberLayer}
            memberCount={uniqueFilteredMembers.length}
            volcanoCount={magma.volcanoes.length}
            earthquakeCount={magma.earthquakes.length}
            magmaStatus={magma.combinedStatus}
            enabledWmsLayers={enabledWmsLayers}
            wmsStatusMap={wmsStatusMap}
            wmsCheckedAt={wmsCheckedAt}
            onToggleWmsLayer={handleToggleWmsLayer}
            onRetryWmsLayer={handleRetryWmsLayer}
            onToggleHazardLayer={setShowHazardLayer}
            onToggleMemberLayer={setShowMemberLayer}
            onSelectHazard={(id) => setSelectedHazardId(id)}
          />
        </aside>
      </div>
    </div>
  );
}
