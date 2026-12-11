"use client";

const MAGMA_VOLCANO_LEGEND = [
  { label: "G. Api Lv. I Normal", dotClass: "bg-status-safe", textClass: "text-status-safe" },
  { label: "Lv. II Waspada", dotClass: "bg-status-warn", textClass: "text-status-warn" },
  { label: "Lv. III Siaga", dotClass: "bg-primary-strong", textClass: "text-primary-strong" },
  { label: "Lv. IV Awas", dotClass: "bg-status-sos", textClass: "text-status-sos" },
] as const;

const CITIZEN_LEGEND = [
  { glyph: "!", label: "SOS Aktif", bg: "bg-status-sos", text: "text-status-sos" },
  { glyph: "?", label: "Belum Konfirmasi", bg: "bg-status-warn", text: "text-status-warn" },
  { glyph: "A", label: "Aman Terkonfirmasi", bg: "bg-status-safe", text: "text-status-safe" },
] as const;

export function HazardMapLegend({
  compact,
  showLocalFallbackLegend = false,
}: {
  compact: boolean;
  showLocalFallbackLegend?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border bg-surface px-4 py-2.5 text-xs text-ink">
      {MAGMA_VOLCANO_LEGEND.map((item) => (
        <span
          key={item.label}
          className={`inline-flex items-center gap-1.5 font-semibold ${item.textClass}`}
        >
          <span className={`inline-block h-3 w-3 rounded-full ${item.dotClass}`} />
          <span>{item.label}</span>
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5 font-semibold text-navy">
        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border-2 border-navy bg-surface text-[9px] font-bold text-navy">
          M
        </span>
        <span>Episenter Gempa</span>
      </span>
      <span className="inline-flex items-center gap-1.5 font-semibold text-status-sos">
        <span className="inline-block h-3 w-3 rounded-sm border-2 border-status-sos bg-status-sos-soft" />
        <span>Potensi Tsunami</span>
      </span>
      <span className="inline-flex items-center gap-1.5 font-semibold text-navy">
        <span className="inline-block h-3 w-3 rounded-full border-2 border-navy bg-primary-soft" />
        <span>Titik Inspeksi Peta</span>
      </span>

      {CITIZEN_LEGEND.map((item) => (
        <span
          key={item.label}
          className={`inline-flex items-center gap-1.5 font-semibold ${item.text}`}
        >
          <span
            className={`inline-flex h-4 w-4 items-center justify-center rounded-full ${item.bg} text-[10px] font-bold text-white`}
          >
            {item.glyph}
          </span>
          <span>{item.label}</span>
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5 font-medium text-navy">
        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border-2 border-primary-strong bg-navy text-[9px] font-bold text-white">
          K
        </span>
        <span>Klaster Wilayah (Z&le;8)</span>
      </span>
      <span className="inline-flex items-center gap-1.5 font-medium text-status-stale">
        <span className="inline-block h-4 w-4 rounded-full border-2 border-dashed border-status-stale" />
        <span>GPS Basi (&gt;30m)</span>
      </span>

      {!compact ? (
        <span className="inline-flex items-center gap-1.5 font-medium text-navy">
          <span className="inline-block h-3.5 w-3.5 rounded-full border-2 border-dashed border-navy" />
          <span>Area Seleksi Operator</span>
        </span>
      ) : null}

      {showLocalFallbackLegend ? (
        <span className="inline-flex items-center gap-1.5 font-medium text-status-stale">
          <span className="inline-block h-3.5 w-3.5 rounded-full border-2 border-status-stale bg-status-stale-soft" />
          <span>Referensi Lokal (Non-Resmi)</span>
        </span>
      ) : null}
    </div>
  );
}
