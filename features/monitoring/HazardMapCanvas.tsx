"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapBasemapSwitcher } from "@/features/monitoring/MapBasemapSwitcher";
import { getBasemapConfig, type BasemapId } from "@/features/monitoring/mapBasemaps";
import { isValidCoordinatePair } from "@/lib/geo/distanceCalc";
import { findNearestEarthquake, findNearestVolcano } from "@/lib/geo/nearestHazard";
import { CARTO_MIN_ZOOM, DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM } from "@/lib/geo/wmsConfig";
import type { HazardMapCanvasProps } from "@/types/cuak";
import { HazardMapHeader } from "./HazardMapHeader";
import { HazardMapLegend } from "./HazardMapLegend";
import { syncDistanceGroup, syncHazardGroup, syncMemberGroup, syncSelectionGroup } from "./leafletDomHelpers";
import { syncCheckedLocationGroup, syncEarthquakeGroup, syncRealVolcanoGroup } from "./magmaDomHelpers";
import { clearWmsRegistry, getRegionCenterPoint, syncWmsRegistryLayers, zoomMapToCluster, type WmsTrackerEntry } from "./wmsLayerHelpers";

interface VectorGroups {
  realVolcano: L.LayerGroup;
  realEarthquake: L.LayerGroup;
  checkedLocation: L.LayerGroup;
  hazard: L.LayerGroup;
  member: L.LayerGroup;
  selection: L.LayerGroup;
  distance: L.LayerGroup;
}

export function HazardMapCanvas({
  members,
  hazards,
  filter,
  showHazardLayer,
  showMemberLayer,
  enabledWmsLayers,
  selectedMemberId,
  selectedHazardId,
  distanceLine = null,
  heightClassName = "h-112",
  compact = false,
  fullBleed = false,
  volcanoes = [],
  earthquakes = [],
  selectedVolcanoCode = null,
  selectedEarthquakeId = null,
  checkedLocation = null,
  wmsRetryTokens = {},
  onWmsStatusChange,
  onBasemapError,
  onSelectMember,
  onSelectHazard,
  onSelectVolcano,
  onSelectEarthquake,
  onMapClick,
}: HazardMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const basemapLayerRef = useRef<L.TileLayer | null>(null);
  const groupsRef = useRef<VectorGroups | null>(null);
  const wmsRegistryRef = useRef<Map<string, WmsTrackerEntry>>(new Map());
  const lastFittedScopeRef = useRef<string | null>(null);
  const basemapLoadedRef = useRef(false);
  const basemapErrorsRef = useRef(0);

  const callbacksRef = useRef({
    onSelectMember,
    onSelectHazard,
    onSelectVolcano,
    onSelectEarthquake,
    onMapClick,
    onWmsStatusChange,
    onBasemapError,
  });

  const [basemapId, setBasemapId] = useState<BasemapId>("osm");
  const [zoomLevel, setZoomLevel] = useState<number>(DEFAULT_MAP_ZOOM);
  const [basemapOffline, setBasemapOffline] = useState(false);

  useEffect(() => {
    callbacksRef.current = {
      onSelectMember,
      onSelectHazard,
      onSelectVolcano,
      onSelectEarthquake,
      onMapClick,
      onWmsStatusChange,
      onBasemapError,
    };
  });

  const nearestVolcano = useMemo(
    () => (checkedLocation ? findNearestVolcano(checkedLocation.lat, checkedLocation.lng, volcanoes) : null),
    [checkedLocation, volcanoes]
  );

  const nearestEarthquake = useMemo(
    () => (checkedLocation ? findNearestEarthquake(checkedLocation.lat, checkedLocation.lng, earthquakes) : null),
    [checkedLocation, earthquakes]
  );

  const showLocalFallbackHazards = showHazardLayer && volcanoes.length === 0;

  const handleBasemapChange = useCallback((nextId: BasemapId) => {
    basemapLoadedRef.current = false;
    basemapErrorsRef.current = 0;
    setBasemapOffline(false);
    callbacksRef.current.onBasemapError?.(false);
    setBasemapId(nextId);
  }, []);

  const fitMapToCurrentScope = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;

    const points: [number, number][] = [];
    for (const m of members) {
      if (m.location.freshness !== "unavailable" && isValidCoordinatePair(m.location.latitude, m.location.longitude)) {
        points.push([m.location.latitude as number, m.location.longitude as number]);
      }
    }

    if (filter.useRadiusFilter && isValidCoordinatePair(filter.radiusCenterLat, filter.radiusCenterLng)) {
      points.push([filter.radiusCenterLat, filter.radiusCenterLng]);
    }

    const regionCenter = getRegionCenterPoint(filter.kabupatenId, filter.kecamatanId);
    if (points.length === 0 && regionCenter) {
      points.push(regionCenter);
    }

    if (points.length === 0 && showLocalFallbackHazards) {
      for (const h of hazards) {
        if (isValidCoordinatePair(h.latitude, h.longitude)) {
          points.push([h.latitude, h.longitude]);
        }
      }
    }

    if (points.length >= 2) {
      map.fitBounds(L.latLngBounds(points), { padding: compact ? [24, 24] : [40, 40], maxZoom: 13 });
    } else if (points.length === 1) {
      map.setView(points[0], filter.kecamatanId !== "all" ? 12 : 11);
    } else {
      map.setView([DEFAULT_MAP_CENTER[0], DEFAULT_MAP_CENTER[1]], DEFAULT_MAP_ZOOM);
    }
  }, [
    members,
    hazards,
    showLocalFallbackHazards,
    filter.kabupatenId,
    filter.kecamatanId,
    filter.useRadiusFilter,
    filter.radiusCenterLat,
    filter.radiusCenterLng,
    compact,
  ]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const map = L.map(containerRef.current, {
      zoomControl: false,
      attributionControl: true,
      scrollWheelZoom: true,
      doubleClickZoom: true,
      touchZoom: true,
      boxZoom: true,
      dragging: true,
      center: [DEFAULT_MAP_CENTER[0], DEFAULT_MAP_CENTER[1]],
      zoom: DEFAULT_MAP_ZOOM,
      zoomAnimation: !prefersReducedMotion,
      fadeAnimation: !prefersReducedMotion,
      markerZoomAnimation: !prefersReducedMotion,
    });
    mapRef.current = map;

    groupsRef.current = {
      realVolcano: L.layerGroup().addTo(map),
      realEarthquake: L.layerGroup().addTo(map),
      checkedLocation: L.layerGroup().addTo(map),
      hazard: L.layerGroup().addTo(map),
      member: L.layerGroup().addTo(map),
      selection: L.layerGroup().addTo(map),
      distance: L.layerGroup().addTo(map),
    };

    map.on("zoomend", () => setZoomLevel(map.getZoom()));
    map.on("click", (event: L.LeafletMouseEvent) => {
      callbacksRef.current.onMapClick?.(event.latlng.lat, event.latlng.lng);
    });

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => map.invalidateSize({ animate: false }))
        : null;
    resizeObserver?.observe(containerRef.current);

    const wmsRegistry = wmsRegistryRef.current;
    return () => {
      resizeObserver?.disconnect();
      if (basemapLayerRef.current) {
        basemapLayerRef.current.off();
        basemapLayerRef.current = null;
      }
      clearWmsRegistry(map, wmsRegistry);
      map.remove();
      mapRef.current = null;
      groupsRef.current = null;
      lastFittedScopeRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const config = getBasemapConfig(basemapId);
    if (basemapLayerRef.current) {
      basemapLayerRef.current.off();
      map.removeLayer(basemapLayerRef.current);
      basemapLayerRef.current = null;
    }

    const basemap = L.tileLayer(config.url, {
      minZoom: CARTO_MIN_ZOOM,
      maxZoom: config.maxZoom,
      attribution: config.attribution,
      ...(config.subdomains ? { subdomains: config.subdomains } : {}),
    });

    basemap.on("tileload", () => {
      basemapLoadedRef.current = true;
      basemapErrorsRef.current = 0;
      setBasemapOffline(false);
      callbacksRef.current.onBasemapError?.(false);
    });
    basemap.on("tileerror", () => {
      basemapErrorsRef.current += 1;
      if (!basemapLoadedRef.current || basemapErrorsRef.current >= 3) {
        setBasemapOffline(true);
        callbacksRef.current.onBasemapError?.(true);
      }
    });
    basemap.addTo(map);
    basemapLayerRef.current = basemap;

    if (map.getZoom() > config.maxZoom) {
      map.setZoom(config.maxZoom);
    }

    return () => {
      basemap.off();
      if (mapRef.current && basemapLayerRef.current === basemap) {
        map.removeLayer(basemap);
        basemapLayerRef.current = null;
      }
    };
  }, [basemapId]);

  const scopeKey = `${filter.kabupatenId}|${filter.kecamatanId}|${filter.useRadiusFilter}`;
  useEffect(() => {
    if (lastFittedScopeRef.current !== scopeKey) {
      lastFittedScopeRef.current = scopeKey;
      fitMapToCurrentScope();
    }
  }, [scopeKey, fitMapToCurrentScope]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    syncWmsRegistryLayers(map, wmsRegistryRef.current, enabledWmsLayers, wmsRetryTokens, (layerId, state) =>
      callbacksRef.current.onWmsStatusChange?.(layerId, state)
    );
  }, [enabledWmsLayers, wmsRetryTokens]);

  useEffect(() => {
    const group = groupsRef.current?.realVolcano;
    if (group) {
      syncRealVolcanoGroup(group, volcanoes, selectedVolcanoCode, showHazardLayer, (code) =>
        callbacksRef.current.onSelectVolcano?.(code)
      );
    }
  }, [volcanoes, selectedVolcanoCode, showHazardLayer]);

  useEffect(() => {
    const group = groupsRef.current?.realEarthquake;
    if (group) {
      syncEarthquakeGroup(group, earthquakes, selectedEarthquakeId, showHazardLayer, (id) =>
        callbacksRef.current.onSelectEarthquake?.(id)
      );
    }
  }, [earthquakes, selectedEarthquakeId, showHazardLayer]);

  useEffect(() => {
    const group = groupsRef.current?.checkedLocation;
    if (group) syncCheckedLocationGroup(group, checkedLocation, nearestVolcano, nearestEarthquake);
  }, [checkedLocation, nearestVolcano, nearestEarthquake]);

  useEffect(() => {
    const group = groupsRef.current?.hazard;
    if (group) {
      syncHazardGroup(group, hazards, selectedHazardId, showLocalFallbackHazards, (id) =>
        callbacksRef.current.onSelectHazard(id)
      );
    }
  }, [hazards, showLocalFallbackHazards, selectedHazardId]);

  useEffect(() => {
    const group = groupsRef.current?.member;
    if (!group) return;
    syncMemberGroup(group, members, selectedMemberId, showMemberLayer, zoomLevel,
      (id) => callbacksRef.current.onSelectMember(id),
      (cluster) => {
        if (mapRef.current) zoomMapToCluster(mapRef.current, cluster);
      }
    );
  }, [members, showMemberLayer, selectedMemberId, zoomLevel]);

  useEffect(() => {
    const group = groupsRef.current?.selection;
    if (group) syncSelectionGroup(group, filter);
  }, [filter]);

  useEffect(() => {
    const group = groupsRef.current?.distance;
    if (group) syncDistanceGroup(group, distanceLine);
  }, [distanceLine]);

  return (
    <div
      className={
        fullBleed
          ? "cuak-leaflet-shell overflow-hidden border-b border-border bg-surface"
          : "cuak-leaflet-shell overflow-hidden rounded-lg border border-border bg-surface"
      }
    >
      <HazardMapHeader
        compact={compact}
        zoomLevel={zoomLevel}
        onZoomOut={() => mapRef.current?.zoomOut()}
        onZoomIn={() => mapRef.current?.zoomIn()}
        onReset={fitMapToCurrentScope}
      />

      <div className="relative bg-canvas">
        <div
          ref={containerRef}
          role="region"
          aria-label="Peta interaktif MAGMA Indonesia, layer geohazard VSI WMS, dan inspeksi lokasi"
          className={`w-full ${heightClassName}`}
        />

        {!compact ? (
          <div className="pointer-events-none absolute right-3 bottom-8 z-[450]">
            <MapBasemapSwitcher value={basemapId} onChange={handleBasemapChange} />
          </div>
        ) : null}

        {basemapOffline ? (
          <div
            role="status"
            className="pointer-events-auto absolute top-3 left-3 z-[500] max-w-sm rounded-lg border border-status-warn/40 bg-surface px-3 py-2 text-xs text-ink shadow-sm"
          >
            <p className="font-bold text-status-warn">Tile basemap sedang tidak tersedia</p>
            <p className="mt-0.5 text-[11px] text-muted">
              Data titik MAGMA dan inspeksi koordinat tetap dapat digunakan.
            </p>
          </div>
        ) : null}
      </div>

      <HazardMapLegend compact={compact} showLocalFallbackLegend={showLocalFallbackHazards} />
    </div>
  );
}
