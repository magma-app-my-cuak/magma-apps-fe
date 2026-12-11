"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { OverviewMapLayerSummary } from "@/features/dashboard/OverviewMapLayerSummary";
import { MyLocationPanel } from "@/features/monitoring/MyLocationPanel";
import type { useMagmaData } from "@/features/monitoring/hooks/useMagmaData";
import type { useMyLocationCheck } from "@/features/monitoring/hooks/useMyLocationCheck";
import { SIMULATED_FAMILY_CIRCLES } from "@/lib/data/simulationDataset";
import {
  calculateMemberHazardDistances,
  formatDistanceKm,
  isValidCoordinatePair,
} from "@/lib/geo/distanceCalc";
import { VSI_WMS_CATALOG } from "@/lib/geo/wmsConfig";
import type {
  FamilyMemberRecord,
  MagmaHazardRecord,
  RegionFilterState,
  WmsLayerLoadState,
} from "@/types/cuak";

const DynamicOverviewHazardMap = dynamic(
  () =>
    import("@/features/monitoring/HazardMapCanvas").then(
      (mod) => mod.HazardMapCanvas
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-80 w-full animate-pulse rounded-lg border border-border bg-canvas p-4 text-sm text-muted">
        Memuat pratinjau peta CARTO Positron &amp; layer WMS VSI...
      </div>
    ),
  }
);

const OVERVIEW_WMS_LAYERS = VSI_WMS_CATALOG.filter((l) => l.defaultEnabled).map(
  (l) => l.qualifiedName
);

interface DashboardOverviewMapProps {
  members: FamilyMemberRecord[];
  hazards: MagmaHazardRecord[];
  filter: RegionFilterState;
  magmaUnavailable: boolean;
  onResetFilter: () => void;
  magma: ReturnType<typeof useMagmaData>;
  locationCheck: ReturnType<typeof useMyLocationCheck>;
}

export function DashboardOverviewMap({
  members,
  hazards,
  filter,
  magmaUnavailable,
  onResetFilter,
  magma,
  locationCheck,
}: DashboardOverviewMapProps) {
  const [showSimulatedCitizens, setShowSimulatedCitizens] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [selectedHazardId, setSelectedHazardId] = useState<string | null>(null);
  const [wmsStatus, setWmsStatus] = useState<WmsLayerLoadState>("idle");
  const [wmsCheckedAt, setWmsCheckedAt] = useState<string | null>(null);
  const [basemapError, setBasemapError] = useState(false);

  const handleToggleSimulatedCitizens = useCallback((checked: boolean) => {
    setShowSimulatedCitizens(checked);
    if (!checked) {
      setSelectedMemberId(null);
    }
  }, []);

  const handleWmsStatusChange = useCallback(
    (_layerId: string, state: WmsLayerLoadState) => {
      setWmsStatus(state);
      setWmsCheckedAt(new Date().toISOString());
    },
    []
  );

  const selectedHazard =
    hazards.find((h) => h.id === selectedHazardId) ?? hazards[0] ?? null;

  const distances = useMemo(
    () =>
      showSimulatedCitizens
        ? calculateMemberHazardDistances(members, hazards, {
            selectedHazardId: selectedHazard?.id ?? null,
            magmaUnavailable,
            selectionCenter: filter.useRadiusFilter
              ? { lat: filter.radiusCenterLat, lng: filter.radiusCenterLng }
              : null,
          })
        : [],
    [
      showSimulatedCitizens,
      members,
      hazards,
      selectedHazard?.id,
      magmaUnavailable,
      filter.useRadiusFilter,
      filter.radiusCenterLat,
      filter.radiusCenterLng,
    ]
  );

  const selectedMember = useMemo(() => {
    if (!showSimulatedCitizens) return null;
    return members.find((m) => m.id === selectedMemberId) ?? members[0] ?? null;
  }, [showSimulatedCitizens, members, selectedMemberId]);

  const selectedDistance = selectedMember
    ? (distances.find((d) => d.memberId === selectedMember.id) ?? null)
    : null;

  const parentFamily = selectedMember
    ? (SIMULATED_FAMILY_CIRCLES.find((c) =>
        c.memberIds.includes(selectedMember.id)
      ) ?? null)
    : null;

  const distanceLine = useMemo(() => {
    if (!showSimulatedCitizens || magmaUnavailable || !selectedMember || !selectedDistance) {
      return null;
    }
    if (!selectedDistance.hasCoordinates || selectedDistance.distanceToTargetKm === null) {
      return null;
    }
    const targetHazard = hazards.find(
      (h) => h.id === selectedDistance.targetHazardId
    );
    if (
      !targetHazard ||
      !isValidCoordinatePair(
        selectedMember.location.latitude,
        selectedMember.location.longitude
      ) ||
      !isValidCoordinatePair(targetHazard.latitude, targetHazard.longitude)
    ) {
      return null;
    }
    const isSim =
      selectedDistance.isSimulatedGps || selectedDistance.isSimulatedHazard;
    return {
      fromLat: selectedMember.location.latitude as number,
      fromLng: selectedMember.location.longitude as number,
      toLat: targetHazard.latitude,
      toLng: targetHazard.longitude,
      label: `${formatDistanceKm(selectedDistance.distanceToTargetKm)}${isSim ? " (SIMULASI)" : ""}`,
    };
  }, [showSimulatedCitizens, magmaUnavailable, selectedMember, selectedDistance, hazards]);

  const selectedVolcano = useMemo(
    () =>
      magma.selectedVolcanoCode
        ? (magma.volcanoes.find((v) => v.code === magma.selectedVolcanoCode) ?? null)
        : null,
    [magma.volcanoes, magma.selectedVolcanoCode]
  );

  const selectedEarthquake = useMemo(
    () =>
      magma.selectedEarthquakeId
        ? (magma.earthquakes.find((eq) => eq.id === magma.selectedEarthquakeId) ?? null)
        : null,
    [magma.earthquakes, magma.selectedEarthquakeId]
  );

  return (
    <section
      aria-label="Ringkasan peta MAGMA Indonesia dan cek lokasi"
      className="rounded-lg border border-border bg-surface p-5"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-base font-bold text-navy">
            Ringkasan Peta MAGMA Indonesia &amp; VSI WMS
          </h2>
          <p className="mt-1 text-xs text-muted">
            Basemap CARTO Positron dengan data gunung api &amp; gempabumi MAGMA Open API v2, layer langsung VSI WMS, serta cek paparan lokasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-canvas px-3 py-2 text-xs font-semibold text-navy hover:border-navy">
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

          <Link
            href="/monitoring"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-primary-strong px-4 py-2 text-xs font-semibold text-white transition hover:bg-navy"
          >
            Buka Monitoring Peta Penuh
          </Link>
        </div>
      </div>

      {!magmaUnavailable && wmsStatus === "unavailable" ? (
        <div
          role="status"
          className="mt-3 rounded-lg border border-status-warn/35 bg-status-warn-soft px-3.5 py-2.5 text-xs text-status-warn"
        >
          <span className="font-bold">Layer WMS VSI tidak tersedia saat ini</span>{" "}
          — ketiadaan layer bukan bukti wilayah aman. Data titik MAGMA dan cek lokasi tetap berjalan.
        </div>
      ) : null}

      {basemapError ? (
        <div
          role="status"
          className="mt-3 rounded-lg border border-status-stale/30 bg-status-stale-soft px-3.5 py-2 text-xs text-status-stale"
        >
          Tile basemap CARTO sedang offline. Data titik MAGMA dan cek koordinat tetap aktif.
        </div>
      ) : null}

      {showSimulatedCitizens && members.length === 0 ? (
        <div
          role="status"
          className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-canvas px-3.5 py-2.5 text-xs"
        >
          <span className="font-medium text-navy">
            Tidak ada marker GPS warga (simulasi) pada filter ini. Layer VSI WMS dan titik gunung api tetap ditampilkan.
          </span>
          <button
            type="button"
            onClick={onResetFilter}
            className="min-h-11 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-navy hover:border-primary-strong"
          >
            Reset Filter
          </button>
        </div>
      ) : null}

      <div className="mt-4">
        <DynamicOverviewHazardMap
          members={members}
          hazards={hazards}
          filter={filter}
          magmaUnavailable={magmaUnavailable}
          showHazardLayer={true}
          showMemberLayer={showSimulatedCitizens}
          enabledWmsLayers={magmaUnavailable ? [] : OVERVIEW_WMS_LAYERS}
          selectedMemberId={selectedMember?.id ?? null}
          selectedHazardId={selectedHazard?.id ?? null}
          volcanoes={magma.volcanoes}
          earthquakes={magma.earthquakes}
          selectedVolcanoCode={magma.selectedVolcanoCode}
          selectedEarthquakeId={magma.selectedEarthquakeId}
          checkedLocation={locationCheck.checkedLocation}
          showSimulatedCitizens={showSimulatedCitizens}
          distanceLine={distanceLine}
          heightClassName="h-80"
          compact={true}
          onWmsStatusChange={handleWmsStatusChange}
          onBasemapError={setBasemapError}
          onSelectMember={setSelectedMemberId}
          onSelectHazard={setSelectedHazardId}
          onSelectVolcano={(code) => {
            void magma.loadVolcanoDetail(code);
          }}
          onSelectEarthquake={(id) => magma.setSelectedEarthquakeId(id)}
          onMapClick={(lat, lng) => {
            void locationCheck.checkCoordinates(lat, lng);
          }}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <OverviewMapLayerSummary
          magmaUnavailable={magmaUnavailable}
          wmsStatus={wmsStatus}
          wmsCheckedAt={wmsCheckedAt}
          volcanoCount={magma.volcanoes.length}
          earthquakeCount={magma.earthquakes.length}
          combinedStatus={magma.combinedStatus}
          selectedVolcano={selectedVolcano}
          selectedEarthquake={selectedEarthquake}
          volcanoDetail={magma.volcanoDetail}
          volcanoDetailLoading={magma.volcanoDetailLoading}
          showSimulatedCitizens={showSimulatedCitizens}
          selectedMember={selectedMember}
          selectedDistance={selectedDistance}
          parentFamily={parentFamily}
        />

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
      </div>
    </section>
  );
}
