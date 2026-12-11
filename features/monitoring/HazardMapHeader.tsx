"use client";

interface HazardMapHeaderProps {
  showSimulatedCitizens: boolean;
  compact: boolean;
  zoomLevel: number;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onReset: () => void;
}

export function HazardMapHeader({
  showSimulatedCitizens,
  compact,
  zoomLevel,
  onZoomOut,
  onZoomIn,
  onReset,
}: HazardMapHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {showSimulatedCitizens ? (
          <span className="rounded-md bg-primary px-2 py-0.5 font-mono text-xs font-bold text-obsidian">
            SIMULASI WARGA AKTIF
          </span>
        ) : null}
        <span className="text-xs font-semibold text-navy">
          {compact
            ? "Peta MAGMA Indonesia, CARTO Positron & WMS VSI"
            : "Peta MAGMA Indonesia, WMS VSI & Cek Lokasi"}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onZoomOut}
          aria-label="Perkecil peta"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border bg-surface text-sm font-bold text-navy hover:border-navy"
        >
          -
        </button>
        <span className="min-w-11 text-center font-mono text-xs font-semibold text-ink">
          Z{zoomLevel}
        </span>
        <button
          type="button"
          onClick={onZoomIn}
          aria-label="Perbesar peta"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border bg-surface text-sm font-bold text-navy hover:border-navy"
        >
          +
        </button>
        <button
          type="button"
          onClick={onReset}
          aria-label="Reset tampilan peta ke cakupan awal"
          className="min-h-11 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-navy hover:border-navy"
        >
          Reset
        </button>
      </div>
    </div>
  );
}
