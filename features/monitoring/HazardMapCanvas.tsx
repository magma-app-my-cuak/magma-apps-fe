"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isValidCoordinatePair } from "@/lib/geo/distanceCalc";
import {
  findNearestEarthquake,
  findNearestVolcano,
} from "@/lib/geo/nearestHazard";
import {
  CARTO_MAX_ZOOM,
  CARTO_MIN_ZOOM,
  CARTO_POSITRON_ATTRIBUTION,
  CARTO_POSITRON_URL,
  DEFAULT_MAP_CENTER,
  DEFAULT_MAP_ZOOM,
  VSI_WMS_ENDPOINT,
  buildVsiWmsTileOptions,
  getVsiWmsLayerSpec,
  isValidWorkspaceQualifiedLayer,
} from "@/lib/geo/wmsConfig";
import type { HazardMapCanvasProps, WmsLayerLoadState } from "@/types/cuak";
import { HazardMapHeader } from "./HazardMapHeader";
import { HazardMapLegend } from "./HazardMapLegend";
import {
  syncDistanceGroup,
  syncHazardGroup,
  syncMemberGroup,
  syncSelectionGroup,
} from "./leafletDomHelpers";
import {
  syncCheckedLocationGroup,
  syncEarthquakeGroup,
  syncRealVolcanoGroup,
} from "./magmaDomHelpers";

interface WmsTrackerEntry {
  layer: L.TileLayer.WMS;
  status: WmsLayerLoadState;
  hasLoadedOnce: boolean;
  consecutiveErrorCount: number;
}

interface VectorGroups {
  realVolcano: L.LayerGroup;
  realEarthquake: L.LayerGroup;
  checkedLocation: L.LayerGroup;
  hazard: L.LayerGroup;
  member: L.LayerGroup;
  selection: L.LayerGroup;
  distance: L.LayerGroup;
}

const INDONESIA_CENTER: readonly [number, number] = [-2.5, 118.0];
const INDONESIA_ZOOM = 5;

export function HazardMapCanvas({
  members,
  hazards,
  filter,
  magmaUnavailable,
  showHazardLayer,
  showMemberLayer,
  enabledWmsLayers,
  selectedMemberId,
  selectedHazardId,
  distanceLine = null,
  heightClassName = "h-112",
  compact = false,
  volcanoes = [],
  earthquakes = [],
  selectedVolcanoCode = null,
  selectedEarthquakeId = null,
  checkedLocation = null,
  showSimulatedCitizens = false,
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
  const groupsRef = useRef<VectorGroups | null>(null);
  const wmsRegistryRef = useRef<Map<string, WmsTrackerEntry>>(new Map());
  const lastFittedScopeRef = useRef<string | null>(null);
  const prevShowSimRef = useRef<boolean>(showSimulatedCitizens);
  const initialShowSimRef = useRef<boolean>(showSimulatedCitizens);
  const basemapLoadedRef = useRef(false);
  const basemapErrorsRef = useRef(0);

  const callbacksRef = useRef({
    onSelectMember, onSelectHazard, onSelectVolcano, onSelectEarthquake,
    onMapClick, onWmsStatusChange, onBasemapError,
  });

  const [zoomLevel, setZoomLevel] = useState<number>(
    showSimulatedCitizens ? DEFAULT_MAP_ZOOM : INDONESIA_ZOOM
  );
  const [basemapOffline, setBasemapOffline] = useState(false);

  useEffect(() => {
    callbacksRef.current = {
      onSelectMember, onSelectHazard, onSelectVolcano, onSelectEarthquake,
      onMapClick, onWmsStatusChange, onBasemapError,
    };
  }, [onSelectMember, onSelectHazard, onSelectVolcano, onSelectEarthquake, onMapClick, onWmsStatusChange, onBasemapError]);

  const nearestVolcano = useMemo(
    () => (checkedLocation ? findNearestVolcano(checkedLocation.lat, checkedLocation.lng, volcanoes) : null),
    [checkedLocation, volcanoes]
  );

  const nearestEarthquake = useMemo(
    () => (checkedLocation ? findNearestEarthquake(checkedLocation.lat, checkedLocation.lng, earthquakes) : null),
    [checkedLocation, earthquakes]
  );

  const fitMapToCurrentScope = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!showSimulatedCitizens) {
      map.setView([INDONESIA_CENTER[0], INDONESIA_CENTER[1]], INDONESIA_ZOOM);
      return;
    }

    const points: [number, number][] = [];
    for (const m of members) {
      if (m.location.freshness !== "unavailable" && isValidCoordinatePair(m.location.latitude, m.location.longitude)) {
        points.push([m.location.latitude as number, m.location.longitude as number]);
      }
    }
    if (!magmaUnavailable && showHazardLayer) {
      for (const h of hazards) {
        if (isValidCoordinatePair(h.latitude, h.longitude)) points.push([h.latitude, h.longitude]);
      }
    }
    if (filter.useRadiusFilter && isValidCoordinatePair(filter.radiusCenterLat, filter.radiusCenterLng)) {
      points.push([filter.radiusCenterLat, filter.radiusCenterLng]);
    }

    if (points.length >= 2) {
      map.fitBounds(L.latLngBounds(points), { padding: compact ? [24, 24] : [40, 40], maxZoom: 13 });
    } else if (points.length === 1) {
      map.setView(points[0], 12);
    } else {
      map.setView([DEFAULT_MAP_CENTER[0], DEFAULT_MAP_CENTER[1]], DEFAULT_MAP_ZOOM);
    }
  }, [
    showSimulatedCitizens,
    members,
    hazards,
    magmaUnavailable,
    showHazardLayer,
    filter.useRadiusFilter,
    filter.radiusCenterLat,
    filter.radiusCenterLng,
    compact,
  ]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const initCenter = initialShowSimRef.current ? DEFAULT_MAP_CENTER : INDONESIA_CENTER;
    const initZoom = initialShowSimRef.current ? DEFAULT_MAP_ZOOM : INDONESIA_ZOOM;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const map = L.map(containerRef.current, {
      zoomControl: false,
      attributionControl: true,
      center: [initCenter[0], initCenter[1]],
      zoom: initZoom,
      zoomAnimation: !prefersReducedMotion,
      fadeAnimation: !prefersReducedMotion,
      markerZoomAnimation: !prefersReducedMotion,
    });
    mapRef.current = map;

    const basemap = L.tileLayer(CARTO_POSITRON_URL, {
      minZoom: CARTO_MIN_ZOOM,
      maxZoom: CARTO_MAX_ZOOM,
      attribution: CARTO_POSITRON_ATTRIBUTION,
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
        ? new ResizeObserver(() => {
            map.invalidateSize({ animate: false });
          })
        : null;
    resizeObserver?.observe(containerRef.current);

    const wmsRegistry = wmsRegistryRef.current;
    return () => {
      resizeObserver?.disconnect();
      basemap.off();
      for (const entry of wmsRegistry.values()) {
        entry.layer.off();
        map.removeLayer(entry.layer);
      }
      wmsRegistry.clear();
      map.remove();
      mapRef.current = null;
      groupsRef.current = null;
      lastFittedScopeRef.current = null;
    };
  }, []);

  const scopeKey = `${filter.kabupatenId}|${filter.kecamatanId}`;
  useEffect(() => {
    const toggledSim = prevShowSimRef.current !== showSimulatedCitizens;
    prevShowSimRef.current = showSimulatedCitizens;
    if (lastFittedScopeRef.current === null) {
      lastFittedScopeRef.current = scopeKey;
      if (showSimulatedCitizens) fitMapToCurrentScope();
      return;
    }
    if (toggledSim || (showSimulatedCitizens && lastFittedScopeRef.current !== scopeKey)) {
      lastFittedScopeRef.current = scopeKey;
      fitMapToCurrentScope();
      return;
    }
    lastFittedScopeRef.current = scopeKey;
  }, [scopeKey, showSimulatedCitizens, fitMapToCurrentScope]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const registry = wmsRegistryRef.current;
    const desiredIds = magmaUnavailable
      ? []
      : Array.from(new Set(enabledWmsLayers)).filter(
          (id) => isValidWorkspaceQualifiedLayer(id) && getVsiWmsLayerSpec(id) !== null
        );

    for (const [existingId, entry] of registry.entries()) {
      if (!desiredIds.includes(existingId)) {
        entry.layer.off();
        map.removeLayer(entry.layer);
        registry.delete(existingId);
        callbacksRef.current.onWmsStatusChange?.(existingId, "idle");
      }
    }

    for (const layerId of desiredIds) {
      if (registry.has(layerId)) continue;
      const wmsLayer = L.tileLayer.wms(VSI_WMS_ENDPOINT, buildVsiWmsTileOptions(layerId));
      const tracker: WmsTrackerEntry = { layer: wmsLayer, status: "idle", hasLoadedOnce: false, consecutiveErrorCount: 0 };
      const updateStatus = (next: WmsLayerLoadState) => {
        if (tracker.status !== next) {
          tracker.status = next;
          callbacksRef.current.onWmsStatusChange?.(layerId, next);
        }
      };
      wmsLayer.on("loading", () => {
        if (tracker.status === "idle") updateStatus("loading");
      });
      wmsLayer.on("tileload", () => {
        tracker.hasLoadedOnce = true;
        tracker.consecutiveErrorCount = 0;
        updateStatus("ready");
      });
      wmsLayer.on("tileerror", () => {
        tracker.consecutiveErrorCount += 1;
        if (tracker.consecutiveErrorCount >= 3) updateStatus("unavailable");
      });
      registry.set(layerId, tracker);
      wmsLayer.addTo(map);
    }
  }, [enabledWmsLayers, magmaUnavailable]);

  useEffect(() => {
    const group = groupsRef.current?.realVolcano;
    if (group) {
      syncRealVolcanoGroup(group, volcanoes, selectedVolcanoCode, !magmaUnavailable && showHazardLayer, (code) =>
        callbacksRef.current.onSelectVolcano?.(code)
      );
    }
  }, [volcanoes, selectedVolcanoCode, magmaUnavailable, showHazardLayer]);

  useEffect(() => {
    const group = groupsRef.current?.realEarthquake;
    if (group) {
      syncEarthquakeGroup(group, earthquakes, selectedEarthquakeId, !magmaUnavailable && showHazardLayer, (id) =>
        callbacksRef.current.onSelectEarthquake?.(id)
      );
    }
  }, [earthquakes, selectedEarthquakeId, magmaUnavailable, showHazardLayer]);

  useEffect(() => {
    const group = groupsRef.current?.checkedLocation;
    if (group) syncCheckedLocationGroup(group, checkedLocation, nearestVolcano, nearestEarthquake);
  }, [checkedLocation, nearestVolcano, nearestEarthquake]);

  useEffect(() => {
    const group = groupsRef.current?.hazard;
    if (group) {
      syncHazardGroup(group, hazards, selectedHazardId, showSimulatedCitizens && !magmaUnavailable && showHazardLayer, (id) =>
        callbacksRef.current.onSelectHazard(id)
      );
    }
  }, [hazards, magmaUnavailable, showHazardLayer, selectedHazardId, showSimulatedCitizens]);

  useEffect(() => {
    const group = groupsRef.current?.member;
    if (group) {
      syncMemberGroup(group, members, selectedMemberId, showSimulatedCitizens && showMemberLayer, (id) =>
        callbacksRef.current.onSelectMember(id)
      );
    }
  }, [members, showMemberLayer, selectedMemberId, showSimulatedCitizens]);

  useEffect(() => {
    const group = groupsRef.current?.selection;
    if (group) syncSelectionGroup(group, showSimulatedCitizens ? filter : { ...filter, useRadiusFilter: false });
  }, [filter, showSimulatedCitizens]);

  useEffect(() => {
    const group = groupsRef.current?.distance;
    if (group) syncDistanceGroup(group, showSimulatedCitizens ? distanceLine : null);
  }, [distanceLine, showSimulatedCitizens]);

  return (
    <div className="cuak-leaflet-shell overflow-hidden rounded-lg border border-border bg-surface">
      <HazardMapHeader
        showSimulatedCitizens={showSimulatedCitizens}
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
          aria-label="Peta interaktif MAGMA Indonesia, layer geohazard VSI WMS, dan cek lokasi"
          className={`w-full ${heightClassName}`}
        />

        {basemapOffline ? (
          <div
            role="status"
            className="pointer-events-auto absolute top-3 left-3 z-[500] max-w-sm rounded-lg border border-status-warn/40 bg-surface/95 px-3 py-2 text-xs text-ink shadow-sm"
          >
            <p className="font-bold text-status-warn">Tile basemap CARTO sedang offline</p>
            <p className="mt-0.5 text-[11px] text-muted">
              Data titik MAGMA dan cek koordinat tetap dapat digunakan.
            </p>
          </div>
        ) : null}
      </div>

      <HazardMapLegend showSimulatedCitizens={showSimulatedCitizens} compact={compact} />
    </div>
  );
}
