"use client";

import { BASEMAP_OPTIONS, type BasemapId } from "@/features/monitoring/mapBasemaps";

interface MapBasemapSwitcherProps {
  value: BasemapId;
  onChange: (id: BasemapId) => void;
}

export function MapBasemapSwitcher({
  value,
  onChange,
}: MapBasemapSwitcherProps) {
  return (
    <div
      role="group"
      aria-label="Pilih gaya peta dasar"
      className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-lg border border-border bg-surface/95 p-1 shadow-sm backdrop-blur-xs"
    >
      {BASEMAP_OPTIONS.map((option) => {
        const active = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.id)}
            className={`min-h-11 rounded-md border px-3 text-xs font-semibold transition ${
              active
                ? "border-primary-strong bg-primary-soft text-primary-strong"
                : "border-transparent text-navy hover:bg-canvas"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
