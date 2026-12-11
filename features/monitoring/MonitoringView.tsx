"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { useConsole } from "@/features/console/ConsoleContext";
import { DistancePanel } from "@/features/monitoring/DistancePanel";
import { HazardInspectorPanel } from "@/features/monitoring/HazardInspectorPanel";
import { MonitoringStatusBanners } from "@/features/monitoring/MonitoringStatusBanners";
import { MyLocationPanel } from "@/features/monitoring/MyLocationPanel";
import { VolcanoDetailCard } from "@/features/monitoring/VolcanoDetailCard";
import { useMagmaData } from "@/features/monitoring/hooks/useMagmaData";
import { useMyLocationCheck } from "@/features/monitoring/hooks/useMyLocationCheck";
import {
  calculateMemberHazardDistances,
  formatDistanceKm,
  isValidCoordinatePair,
} from "@/lib/geo/distanceCalc";
import { VSI_WMS_CATALOG } from "@/lib/geo/wmsConfig";
import type { WmsLayerLoadState } from "@/types/cuak";

const DynamicHazardMapCanvas = dynamic(
  () =>
    import("@/features/monitoring/HazardMapCanvas").then(
      (mod) => mod.HazardMapCanvas
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-[calc(100dvh-12rem)] min-h-[520px] w-full animate-pulse border-b border-border bg-surface p-6 text-sm text-muted lg:h-[calc(100dvh-9.5rem)]">
        Memuat kanvas peta interaktif &amp; layer geohazard VSI...
      </div>
    ),
  }
);

const DEFAULT_WMS_LAYERS = VSI_WMS_CATALOG.filter((l) => l.defaultEnabled).map(
  (l) => l.qualifiedName
);

export function MonitoringView() {
  const {
    filter,
    updateRadiusFilter,
    resetRegionFilter,
    refreshTick,
    uniqueFilteredMembers,
    scopedFamilies,
    scopedHazards,
  } = useConsole();

  const magma = useMagmaData(refreshTick);
  const locationCheck = useMyLocationCheck();

  const [showHazardLayer, setShowHazardLayer] = useState(true);
  const [showMemberLayer, setShowMemberLayer] = useState(true);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [selectedHazardId, setSelectedHazardId] = useState<string | null>(null);
  const [enabledWmsLayers, setEnabledWmsLayers] =
    useState<string[]>(DEFAULT_WMS_LAYERS);
  const [wmsStatusMap, setWmsStatusMap] = useState<
    Record<string, WmsLayerLoadState>
  >({});
  const [wmsRetryTokens, setWmsRetryTokens] = useState<Record<string, number>>(
    {}
  );
  const [wmsCheckedAt, setWmsCheckedAt] = useState<string | null>(null);
  const [basemapError, setBasemapError] = useState(false);

  const handleWmsStatusChange = useCallback(
    (layerId: string, state: WmsLayerLoadState) => {
      setWmsStatusMap((prev) => ({ ...prev, [layerId]: state }));
      setWmsCheckedAt(new Date().toISOString());
    },
    []
  );

  const handleToggleWmsLayer = useCallback((layerId: string) => {
    setEnabledWmsLayers((prev) =>
      prev.includes(layerId)
        ? prev.filter((id) => id !== layerId)
        : [...prev, layerId]
    );
  }, []);

  const handleRetryWmsLayer = useCallback((layerId: string) => {
    setWmsStatusMap((prev) => ({ ...prev, [layerId]: "loading" }));
    setWmsCheckedAt(new Date().toISOString());
    setEnabledWmsLayers((prev) =>
      prev.includes(layerId) ? prev : [...prev, layerId]
    );
    setWmsRetryTokens((prev) => ({
      ...prev,
      [layerId]: (prev[layerId] ?? 0) + 1,
    }));
  }, []);

  const handleSetRadiusCenter = useCallback(
    (lat: number, lng: number) => {
      updateRadiusFilter({
        useRadiusFilter: true,
        radiusCenterLat: lat,
        radiusCenterLng: lng,
      });
    },
    [updateRadiusFilter]
  );

  const selectedHazard =
    scopedHazards.find((h) => h.id === selectedHazardId) ??
    scopedHazards[0] ??
    null;

  const memberDistances = useMemo(
    () =>
      calculateMemberHazardDistances(uniqueFilteredMembers, scopedHazards, {
        selectedHazardId: selectedHazard?.id ?? null,
        magmaUnavailable: false,
        selectionCenter: filter.useRadiusFilter
          ? { lat: filter.radiusCenterLat, lng: filter.radiusCenterLng }
          : null,
      }),
    [
      uniqueFilteredMembers,
      scopedHazards,
      selectedHazard?.id,
      filter.useRadiusFilter,
      filter.radiusCenterLat,
      filter.radiusCenterLng,
    ]
  );

  const selectedMember = useMemo(
    () =>
      uniqueFilteredMembers.find((m) => m.id === selectedMemberId) ?? null,
    [uniqueFilteredMembers, selectedMemberId]
  );

  const distanceLine = useMemo(() => {
    if (!selectedMember) return null;
    const activeRow =
      memberDistances.find((row) => row.memberId === selectedMember.id) ?? null;
    if (
      !activeRow ||
      !activeRow.hasCoordinates ||
      activeRow.distanceToTargetKm === null
    ) {
      return null;
    }

    const hazardObj = scopedHazards.find(
      (h) => h.id === activeRow.targetHazardId
    );
    if (
      !hazardObj ||
      !isValidCoordinatePair(
        selectedMember.location.latitude,
        selectedMember.location.longitude
      ) ||
      !isValidCoordinatePair(hazardObj.latitude, hazardObj.longitude)
    ) {
      return null;
    }

    return {
      fromLat: selectedMember.location.latitude as number,
      fromLng: selectedMember.location.longitude as number,
      toLat: hazardObj.latitude,
      toLng: hazardObj.longitude,
      label: formatDistanceKm(activeRow.distanceToTargetKm),
    };
  }, [memberDistances, selectedMember, scopedHazards]);

  const selectedVolcano = useMemo(
    () =>
      magma.selectedVolcanoCode
        ? (magma.volcanoes.find((v) => v.code === magma.selectedVolcanoCode) ??
          null)
        : null,
    [magma.volcanoes, magma.selectedVolcanoCode]
  );

  const selectedEarthquake = useMemo(
    () =>
      magma.selectedEarthquakeId
        ? (magma.earthquakes.find(
            (eq) => eq.id === magma.selectedEarthquakeId
          ) ?? null)
        : null,
    [magma.earthquakes, magma.selectedEarthquakeId]
  );

  const hasUnavailableWms = enabledWmsLayers.some(
    (id) => wmsStatusMap[id] === "unavailable"
  );

  const parentFamily = selectedMember
    ? (scopedFamilies.find((entry) =>
        entry.circle.memberIds.includes(selectedMember.id)
      )?.circle ?? null)
    : null;

  const unlocatedCount = uniqueFilteredMembers.filter(
    (m) =>
      m.location.latitude === null ||
      m.location.longitude === null ||
      m.location.freshness === "unavailable"
  ).length;

  const magmaUnavailable = magma.combinedStatus.allUnavailable;
  const isLocalReferenceFallback = magma.volcanoes.length === 0;

  return (
    <div className="w-full">
      <div className="flex flex-col gap-3 border-b border-border bg-surface px-4 py-3 lg:flex-row lg:items-center lg:justify-between lg:px-6">
        <div>
          <h1 className="text-xl font-bold text-navy lg:text-2xl">
            Monitoring Peta MAGMA Indonesia &amp; Wilayah Warga
          </h1>
          <p className="mt-0.5 text-xs text-muted sm:text-sm">
            Data gunung api dan gempabumi MAGMA Open API v2, layer WMS VSI ESDM, marker GPS warga, serta inspeksi paparan titik peta.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={magma.refresh}
            disabled={magma.isRefreshing}
            className="min-h-11 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-navy hover:border-primary-strong disabled:opacity-60"
          >
            {magma.isRefreshing ? "Menyegarkan..." : "Segarkan Data MAGMA"}
          </button>

          <Link
            href="/broadcast"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary-strong px-4 py-2 text-xs font-semibold text-white transition hover:bg-navy"
          >
            Targetkan Broadcast Wilayah Ini
          </Link>
        </div>
      </div>

      <DynamicHazardMapCanvas
        fullBleed
        heightClassName="h-[calc(100dvh-12rem)] min-h-[520px] lg:h-[calc(100dvh-9.5rem)]"
        members={uniqueFilteredMembers}
        hazards={scopedHazards}
        filter={filter}
        magmaUnavailable={magmaUnavailable}
        showHazardLayer={showHazardLayer}
        showMemberLayer={showMemberLayer}
        enabledWmsLayers={enabledWmsLayers}
        wmsRetryTokens={wmsRetryTokens}
        selectedMemberId={selectedMember?.id ?? null}
        selectedHazardId={selectedHazard?.id ?? null}
        volcanoes={magma.volcanoes}
        earthquakes={magma.earthquakes}
        selectedVolcanoCode={magma.selectedVolcanoCode}
        selectedEarthquakeId={magma.selectedEarthquakeId}
        checkedLocation={locationCheck.checkedLocation}
        distanceLine={distanceLine}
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

      <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 lg:px-6">
        <MonitoringStatusBanners
          magmaStatus={magma.combinedStatus}
          isRefreshing={magma.isRefreshing}
          onRefreshMagma={magma.refresh}
          hasUnavailableWms={hasUnavailableWms}
          enabledWmsLayers={enabledWmsLayers}
          wmsStatusMap={wmsStatusMap}
          onRetryWmsLayer={handleRetryWmsLayer}
          basemapError={basemapError}
          filter={filter}
          uniqueFilteredCount={uniqueFilteredMembers.length}
          onUpdateRadiusFilter={updateRadiusFilter}
          onResetRegionFilter={resetRegionFilter}
        />

        {unlocatedCount > 0 ? (
          <p className="text-xs text-muted">
            Catatan: {unlocatedCount} warga dalam filter wilayah saat ini tidak memiliki koordinat GPS terakhir sehingga tidak tampil sebagai marker peta.
          </p>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <DistancePanel
              distances={memberDistances}
              selectedMemberId={selectedMember?.id ?? null}
              selectedHazard={selectedHazard}
              isLocalReferenceFallback={isLocalReferenceFallback}
              useRadiusFilter={filter.useRadiusFilter}
              onSelectMember={(id) => setSelectedMemberId(id)}
            />
          </div>

          <aside className="space-y-4">
            <MyLocationPanel
              checkedLocation={locationCheck.checkedLocation}
              exposure={locationCheck.exposure}
              statusMeta={locationCheck.statusMeta}
              isChecking={locationCheck.isChecking}
              outOfBoundsError={locationCheck.outOfBoundsError}
              volcanoes={magma.volcanoes}
              earthquakes={magma.earthquakes}
              magmaLoading={magma.isLoading}
              volcanoFeedStatus={magma.metaMap.volcanoes.sourceStatus}
              earthquakeFeedStatus={magma.metaMap.earthquakes.sourceStatus}
              onClear={locationCheck.clearLocationCheck}
              onSelectVolcano={(code) => {
                void magma.loadVolcanoDetail(code);
              }}
              onSetRadiusCenter={handleSetRadiusCenter}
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
              selectedMember={selectedMember}
              selectedEarthquake={selectedEarthquake}
              selectedHazard={selectedHazard}
              scopedHazards={scopedHazards}
              parentFamily={parentFamily}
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
              onClearEarthquake={() => magma.setSelectedEarthquakeId(null)}
            />
          </aside>
        </div>
      </div>
    </div>
  );
}
