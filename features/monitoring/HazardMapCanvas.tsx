"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  createHazardMarkerElement,
  createMemberMarkerElement,
  getHazardAlertColors,
} from "@/features/monitoring/leafletMarkerElements";
import {
  getBasemapConfig,
  type BasemapId,
} from "@/features/monitoring/mapBasemaps";
import type {
  FamilyMemberRecord,
  MagmaHazardRecord,
  RegionFilterState,
} from "@/types/cuak";

export interface MapZoomCommand {
  type: "in" | "out" | "reset";
  seq: number;
}

interface HazardMapCanvasProps {
  members: FamilyMemberRecord[];
  hazards: MagmaHazardRecord[];
  filter: RegionFilterState;
  magmaUnavailable: boolean;
  showHazardLayer: boolean;
  showMemberLayer: boolean;
  selectedMemberId: string | null;
  selectedHazardId: string | null;
  basemapId: BasemapId;
  zoomCommand: MapZoomCommand | null;
  onZoomChange: (zoom: number) => void;
  onSelectMember: (memberId: string) => void;
  onSelectHazard: (hazardId: string) => void;
}

export function HazardMapCanvas({
  members,
  hazards,
  filter,
  magmaUnavailable,
  showHazardLayer,
  showMemberLayer,
  selectedMemberId,
  selectedHazardId,
  basemapId,
  zoomCommand,
  onZoomChange,
  onSelectMember,
  onSelectHazard,
}: HazardMapCanvasProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const radiusLayerRef = useRef<L.LayerGroup | null>(null);
  const hazardLayerRef = useRef<L.LayerGroup | null>(null);
  const memberLayerRef = useRef<L.LayerGroup | null>(null);

  const [tileErrorCount, setTileErrorCount] = useState(0);

  const onZoomChangeRef = useRef(onZoomChange);
  const onSelectMemberRef = useRef(onSelectMember);
  const onSelectHazardRef = useRef(onSelectHazard);
  const latestScopeRef = useRef({
    members,
    hazards,
    filter,
    magmaUnavailable,
    showHazardLayer,
  });

  useEffect(() => {
    onZoomChangeRef.current = onZoomChange;
    onSelectMemberRef.current = onSelectMember;
    onSelectHazardRef.current = onSelectHazard;
    latestScopeRef.current = {
      members,
      hazards,
      filter,
      magmaUnavailable,
      showHazardLayer,
    };
  });

  const fitViewportToScope = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;

    const scope = latestScopeRef.current;
    const points: L.LatLngExpression[] = [];

    for (const member of scope.members) {
      if (
        member.location.latitude !== null &&
        member.location.longitude !== null
      ) {
        points.push([member.location.latitude, member.location.longitude]);
      }
    }

    if (!scope.magmaUnavailable && scope.showHazardLayer) {
      for (const hazard of scope.hazards) {
        points.push([hazard.latitude, hazard.longitude]);
      }
    }

    if (scope.filter.useRadiusFilter) {
      points.push([
        scope.filter.radiusCenterLat,
        scope.filter.radiusCenterLng,
      ]);
    }

    if (points.length >= 2) {
      map.fitBounds(L.latLngBounds(points), {
        padding: [72, 72],
        maxZoom: 13,
      });
    } else if (points.length === 1) {
      map.setView(points[0], 12);
    } else {
      map.setView(
        [scope.filter.radiusCenterLat, scope.filter.radiusCenterLng],
        12
      );
    }
  }, []);

  // Initialize Leaflet map once on mount
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const initialScope = latestScopeRef.current;
    const map = L.map(container, {
      center: [
        initialScope.filter.radiusCenterLat,
        initialScope.filter.radiusCenterLng,
      ],
      zoom: 11,
      minZoom: 5,
      maxZoom: 19,
      zoomControl: false,
      scrollWheelZoom: true,
      doubleClickZoom: true,
      touchZoom: true,
      boxZoom: true,
      dragging: true,
      attributionControl: true,
    });

    const radiusGroup = L.layerGroup().addTo(map);
    const hazardGroup = L.layerGroup().addTo(map);
    const memberGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    radiusLayerRef.current = radiusGroup;
    hazardLayerRef.current = hazardGroup;
    memberLayerRef.current = memberGroup;

    const handleZoomEnd = () => {
      onZoomChangeRef.current(Math.round(map.getZoom()));
    };
    map.on("zoomend", handleZoomEnd);

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            map.invalidateSize({ pan: false });
          })
        : null;
    observer?.observe(container);

    return () => {
      observer?.disconnect();
      map.off("zoomend", handleZoomEnd);
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      radiusLayerRef.current = null;
      hazardLayerRef.current = null;
      memberLayerRef.current = null;
    };
  }, []);

  // Sync active basemap tile layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const config = getBasemapConfig(basemapId);
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    const tileLayer = L.tileLayer(config.url, {
      maxZoom: config.maxZoom,
      attribution: config.attribution,
      ...(config.subdomains ? { subdomains: config.subdomains } : {}),
    });

    const handleTileError = () => {
      setTileErrorCount((count) => count + 1);
    };
    const handleTileLoad = () => {
      setTileErrorCount(0);
    };

    tileLayer.on("tileerror", handleTileError);
    tileLayer.on("load", handleTileLoad);
    tileLayer.addTo(map);
    tileLayerRef.current = tileLayer;

    if (map.getZoom() > config.maxZoom) {
      map.setZoom(config.maxZoom);
    }

    return () => {
      tileLayer.off("tileerror", handleTileError);
      tileLayer.off("load", handleTileLoad);
      if (mapRef.current && tileLayerRef.current === tileLayer) {
        map.removeLayer(tileLayer);
        tileLayerRef.current = null;
      }
    };
  }, [basemapId]);

  // Refit viewport only when administrative region filter changes
  useEffect(() => {
    fitViewportToScope();
  }, [filter.kabupatenId, filter.kecamatanId, fitViewportToScope]);

  // Respond to HUD zoom button commands
  useEffect(() => {
    if (!zoomCommand) return;
    const map = mapRef.current;
    if (!map) return;

    if (zoomCommand.type === "in") {
      map.zoomIn();
    } else if (zoomCommand.type === "out") {
      map.zoomOut();
    } else if (zoomCommand.type === "reset") {
      fitViewportToScope();
    }
  }, [zoomCommand, fitViewportToScope]);

  // Synchronize radius circle, MAGMA hazard layers, and citizen markers
  useEffect(() => {
    const radiusGroup = radiusLayerRef.current;
    const hazardGroup = hazardLayerRef.current;
    const memberGroup = memberLayerRef.current;
    if (!radiusGroup || !hazardGroup || !memberGroup) return;

    radiusGroup.clearLayers();
    hazardGroup.clearLayers();
    memberGroup.clearLayers();

    if (filter.useRadiusFilter) {
      L.circle([filter.radiusCenterLat, filter.radiusCenterLng], {
        radius: filter.radiusKm * 1000,
        color: "#111a4a",
        weight: 2,
        dashArray: "6 4",
        fillColor: "#111a4a",
        fillOpacity: 0.08,
        interactive: false,
      }).addTo(radiusGroup);

      L.circleMarker([filter.radiusCenterLat, filter.radiusCenterLng], {
        radius: 4,
        color: "#111a4a",
        weight: 2,
        fillColor: "#111a4a",
        fillOpacity: 1,
        interactive: false,
      }).addTo(radiusGroup);
    }

    if (!magmaUnavailable && showHazardLayer) {
      for (const hazard of hazards) {
        const { fill, stroke } = getHazardAlertColors(hazard.alertLevel);
        const selected = selectedHazardId === hazard.id;

        const zoneCircle = L.circle([hazard.latitude, hazard.longitude], {
          radius: (hazard.recommendedRadiusKm ?? 4) * 1000,
          color: stroke,
          weight: selected ? 3 : 1.75,
          fillColor: stroke,
          fillOpacity: fill.includes("0.18") ? 0.18 : 0.15,
        });
        zoneCircle.on("click", () => onSelectHazardRef.current(hazard.id));
        zoneCircle.addTo(hazardGroup);

        const marker = L.marker([hazard.latitude, hazard.longitude], {
          keyboard: true,
          title: hazard.title,
          icon: L.divIcon({
            className: "",
            html: createHazardMarkerElement(hazard, selected),
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          }),
        });
        marker.on("click", () => onSelectHazardRef.current(hazard.id));
        marker.addTo(hazardGroup);
      }
    }

    if (showMemberLayer) {
      for (const member of members) {
        if (
          member.location.latitude === null ||
          member.location.longitude === null
        ) {
          continue;
        }
        const selected = selectedMemberId === member.id;
        const marker = L.marker(
          [member.location.latitude, member.location.longitude],
          {
            keyboard: true,
            title: member.displayName,
            icon: L.divIcon({
              className: "",
              html: createMemberMarkerElement(member, selected),
              iconSize: [36, 36],
              iconAnchor: [18, 18],
            }),
          }
        );
        marker.on("click", () => onSelectMemberRef.current(member.id));
        marker.addTo(memberGroup);
      }
    }
  }, [
    members,
    hazards,
    filter.useRadiusFilter,
    filter.radiusKm,
    filter.radiusCenterLat,
    filter.radiusCenterLng,
    magmaUnavailable,
    showHazardLayer,
    showMemberLayer,
    selectedMemberId,
    selectedHazardId,
  ]);

  return (
    <div className="isolate relative z-0 h-full w-full overflow-hidden bg-[#eef1f6]">
      <div
        ref={mapContainerRef}
        className="h-full w-full"
        aria-label="Peta interaktif sebaran lokasi warga dan zona bahaya MAGMA"
      />
      {tileErrorCount > 0 ? (
        <div
          role="status"
          className="pointer-events-none absolute top-20 left-3 z-10 max-w-sm rounded-lg border border-status-warn/30 bg-status-warn-soft px-3 py-2 text-xs font-medium text-status-warn shadow-sm"
        >
          Sebagian tile peta gagal dimuat (cek koneksi). Marker &amp; radius tetap aktif.
        </div>
      ) : null}
    </div>
  );
}
