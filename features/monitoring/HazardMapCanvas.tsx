"use client";

import { useMemo, useState } from "react";
import { haversineDistanceKm } from "@/lib/geo/hazardMath";
import type {
  FamilyMemberRecord,
  MagmaHazardRecord,
  RegionFilterState,
} from "@/types/cuak";

interface HazardMapCanvasProps {
  members: FamilyMemberRecord[];
  hazards: MagmaHazardRecord[];
  filter: RegionFilterState;
  magmaUnavailable: boolean;
  showHazardLayer: boolean;
  showMemberLayer: boolean;
  selectedMemberId: string | null;
  selectedHazardId: string | null;
  onSelectMember: (memberId: string) => void;
  onSelectHazard: (hazardId: string) => void;
}

const SVG_WIDTH = 760;
const SVG_HEIGHT = 460;
const PADDING = 48;

export function HazardMapCanvas({
  members,
  hazards,
  filter,
  magmaUnavailable,
  showHazardLayer,
  showMemberLayer,
  selectedMemberId,
  selectedHazardId,
  onSelectMember,
  onSelectHazard,
}: HazardMapCanvasProps) {
  const [zoom, setZoom] = useState(1);

  const locatedMembers = useMemo(
    () =>
      members.filter(
        (m) => m.location.latitude !== null && m.location.longitude !== null
      ),
    [members]
  );

  const bounds = useMemo(() => {
    const lats: number[] = [filter.radiusCenterLat];
    const lngs: number[] = [filter.radiusCenterLng];

    for (const m of locatedMembers) {
      if (m.location.latitude !== null && m.location.longitude !== null) {
        lats.push(m.location.latitude);
        lngs.push(m.location.longitude);
      }
    }
    if (!magmaUnavailable && showHazardLayer) {
      for (const h of hazards) {
        lats.push(h.latitude);
        lngs.push(h.longitude);
      }
    }

    const minLat = Math.min(...lats) - 0.04;
    const maxLat = Math.max(...lats) + 0.04;
    const minLng = Math.min(...lngs) - 0.05;
    const maxLng = Math.max(...lngs) + 0.05;

    return {
      minLat,
      maxLat,
      minLng,
      maxLng,
      latSpan: Math.max(0.08, maxLat - minLat),
      lngSpan: Math.max(0.1, maxLng - minLng),
    };
  }, [
    filter.radiusCenterLat,
    filter.radiusCenterLng,
    locatedMembers,
    hazards,
    magmaUnavailable,
    showHazardLayer,
  ]);

  const project = (lat: number, lng: number) => {
    const normX = (lng - bounds.minLng) / bounds.lngSpan;
    const normY = (bounds.maxLat - lat) / bounds.latSpan;
    const cx = SVG_WIDTH / 2;
    const cy = SVG_HEIGHT / 2;
    const rawX = PADDING + normX * (SVG_WIDTH - PADDING * 2);
    const rawY = PADDING + normY * (SVG_HEIGHT - PADDING * 2);
    return {
      x: cx + (rawX - cx) * zoom,
      y: cy + (rawY - cy) * zoom,
    };
  };

  const kmToPixels = (km: number) => {
    const kmSpan = Math.max(
      1,
      haversineDistanceKm(
        bounds.minLat,
        bounds.minLng,
        bounds.minLat,
        bounds.maxLng
      )
    );
    return ((km / kmSpan) * (SVG_WIDTH - PADDING * 2)) * zoom;
  };

  const selectionCenter = project(
    filter.radiusCenterLat,
    filter.radiusCenterLng
  );

  return (
    <div className="relative overflow-hidden rounded-lg border border-border bg-surface">
      {/* Top map overlay */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-primary px-2 py-0.5 font-mono text-xs font-bold text-obsidian">
            SIMULASI
          </span>
          <span className="text-xs font-medium text-ink">
            Peta Vektor Operasional (Koordinat GPS &amp; Layer Simulasi MAGMA)
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
            aria-label="Perkecil peta"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border bg-surface text-sm font-bold text-navy hover:border-navy"
          >
            -
          </button>
          <span className="min-w-14 text-center font-mono text-xs font-semibold text-ink">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.25, Number((z + 0.25).toFixed(2))))}
            aria-label="Perbesar peta"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border bg-surface text-sm font-bold text-navy hover:border-navy"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="min-h-11 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-navy hover:border-navy"
          >
            Reset
          </button>
        </div>
      </div>

      {/* SVG Map Canvas */}
      <div className="relative bg-canvas">
        <svg
          viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
          role="img"
          aria-label="Peta sebaran lokasi warga terhadap zona bahaya geologi simulasi"
          className="h-105 w-full select-none"
        >
          <rect x="0" y="0" width={SVG_WIDTH} height={SVG_HEIGHT} fill="#eef1f6" />

          {/* Subtle geographic reference lines */}
          {[0.25, 0.5, 0.75].map((ratio) => (
            <g key={ratio}>
              <line
                x1="0"
                y1={SVG_HEIGHT * ratio}
                x2={SVG_WIDTH}
                y2={SVG_HEIGHT * ratio}
                stroke="#dce1eb"
                strokeWidth="1"
              />
              <line
                x1={SVG_WIDTH * ratio}
                y1="0"
                x2={SVG_WIDTH * ratio}
                y2={SVG_HEIGHT}
                stroke="#dce1eb"
                strokeWidth="1"
              />
            </g>
          ))}

          {/* Operator Selection Radius (explicitly distinct from MAGMA hazard radius) */}
          {filter.useRadiusFilter ? (
            <g>
              <circle
                cx={selectionCenter.x}
                cy={selectionCenter.y}
                r={Math.max(16, kmToPixels(filter.radiusKm))}
                fill="rgba(17, 26, 74, 0.08)"
                stroke="#111a4a"
                strokeWidth="2"
                strokeDasharray="6 4"
              />
              <circle
                cx={selectionCenter.x}
                cy={selectionCenter.y}
                r="4"
                fill="#111a4a"
              />
            </g>
          ) : null}

          {/* MAGMA Hazard Layers */}
          {!magmaUnavailable && showHazardLayer
            ? hazards.map((hazard) => {
                const pos = project(hazard.latitude, hazard.longitude);
                const rPx = hazard.recommendedRadiusKm
                  ? Math.max(24, kmToPixels(hazard.recommendedRadiusKm))
                  : 28;
                const selected = selectedHazardId === hazard.id;
                const fill =
                  hazard.alertLevel === "awas"
                    ? "rgba(185, 28, 28, 0.16)"
                    : hazard.alertLevel === "siaga"
                    ? "rgba(236, 101, 43, 0.18)"
                    : "rgba(180, 83, 9, 0.14)";
                const stroke =
                  hazard.alertLevel === "awas"
                    ? "#b91c1c"
                    : hazard.alertLevel === "siaga"
                    ? "#b83d0a"
                    : "#b45309";

                return (
                  <g
                    key={hazard.id}
                    onClick={() => onSelectHazard(hazard.id)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={rPx}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={selected ? 3 : 1.75}
                    />
                    <polygon
                      points={`${pos.x},${pos.y - 11} ${pos.x - 10},${pos.y + 8} ${pos.x + 10},${pos.y + 8}`}
                      fill={stroke}
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                    <text
                      x={pos.x}
                      y={pos.y + 22}
                      textAnchor="middle"
                      fill="#111a4a"
                      fontSize="11"
                      fontWeight="700"
                    >
                      {hazard.title.split(" (")[0]}
                    </text>
                  </g>
                );
              })
            : null}

          {/* Citizen Markers */}
          {showMemberLayer
            ? locatedMembers.map((member) => {
                if (
                  member.location.latitude === null ||
                  member.location.longitude === null
                ) {
                  return null;
                }
                const pos = project(
                  member.location.latitude,
                  member.location.longitude
                );
                const selected = selectedMemberId === member.id;
                const fill =
                  member.safetyStatus === "sos"
                    ? "#b91c1c"
                    : member.safetyStatus === "safe"
                    ? "#167e6c"
                    : "#b45309";
                const code =
                  member.safetyStatus === "sos"
                    ? "!"
                    : member.safetyStatus === "safe"
                    ? "A"
                    : "?";

                return (
                  <g
                    key={member.id}
                    onClick={() => onSelectMember(member.id)}
                    className="cursor-pointer"
                  >
                    {member.location.freshness === "stale" ? (
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r="18"
                        fill="none"
                        stroke="#475569"
                        strokeWidth="2"
                        strokeDasharray="3 3"
                      />
                    ) : null}
                    {selected ? (
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r="16"
                        fill="none"
                        stroke="#111a4a"
                        strokeWidth="2.5"
                      />
                    ) : null}
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r="11"
                      fill={fill}
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    <text
                      x={pos.x}
                      y={pos.y + 4}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="11"
                      fontWeight="700"
                    >
                      {code}
                    </text>
                  </g>
                );
              })
            : null}
        </svg>

        {/* Legend Footer */}
        <div className="flex flex-wrap items-center gap-4 border-t border-border bg-surface px-4 py-3 text-xs text-ink">
          <span className="inline-flex items-center gap-1.5 font-semibold text-status-sos">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-status-sos text-[10px] font-bold text-white">
              !
            </span>
            <span>SOS Aktif</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-status-warn">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-status-warn text-[10px] font-bold text-white">
              ?
            </span>
            <span>Belum Konfirmasi</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-status-safe">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-status-safe text-[10px] font-bold text-white">
              A
            </span>
            <span>Aman Terkonfirmasi</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-status-stale">
            <span className="inline-block h-4 w-4 rounded-full border-2 border-dashed border-status-stale" />
            <span>Garis Putus: GPS Basi (&gt;30m)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-primary-strong">
            <span className="inline-block h-3.5 w-3.5 rounded-full border-2 border-primary-strong bg-primary-soft" />
            <span>Zona Rekomendasi MAGMA (Simulasi)</span>
          </span>
        </div>
      </div>
    </div>
  );
}
