"use client";

import Link from "next/link";
import { MagmaLevelBadge } from "@/components/ui/StatusBadges";
import type { MagmaCombinedStatus } from "@/features/monitoring/hooks/useMagmaData";
import { formatTimeWib } from "@/lib/geo/hazardMath";
import type { MagmaAlertLevel } from "@/types/cuak";
import type {
  MagmaEarthquakeItem,
  MagmaGunungApiDashboard,
  MagmaStatusDateSummary,
  MagmaVolcanoStatusCode,
} from "@/types/magma";

interface MagmaStatusSummaryCardProps {
  gunungApiDashboard: MagmaGunungApiDashboard | null;
  statusDate: MagmaStatusDateSummary | null;
  latestEarthquake: MagmaEarthquakeItem | null;
  combinedStatus: MagmaCombinedStatus;
  isLoading: boolean;
  isRefreshing: boolean;
  magmaUnavailable: boolean;
  onRefresh: () => void;
}

const LEVEL_TO_ALERT: Record<MagmaVolcanoStatusCode, MagmaAlertLevel> = {
  1: "normal",
  2: "waspada",
  3: "siaga",
  4: "awas",
};

const LEVEL_STYLES: Record<MagmaVolcanoStatusCode, string> = {
  4: "border-status-sos/30 bg-status-sos-soft text-status-sos",
  3: "border-primary-strong/30 bg-primary-soft text-primary-strong",
  2: "border-status-warn/30 bg-status-warn-soft text-status-warn",
  1: "border-status-safe/30 bg-status-safe-soft text-status-safe",
};

function getSourceLabel(status: MagmaCombinedStatus["sourceStatus"]): string {
  if (status === "live") return "LIVE";
  if (status === "cached") return "CACHE";
  if (status === "stale_rate_limited") return "CACHE (429)";
  if (status === "stale_error") return "CACHE (STALE)";
  return "OFFLINE";
}

export function MagmaStatusSummaryCard({
  gunungApiDashboard,
  statusDate,
  latestEarthquake,
  combinedStatus,
  isLoading,
  isRefreshing,
  magmaUnavailable,
  onRefresh,
}: MagmaStatusSummaryCardProps) {
  const levels = [4, 3, 2, 1].map((lvl) => {
    const code = lvl as MagmaVolcanoStatusCode;
    const dashEntry = gunungApiDashboard?.levels.find((l) => l.level === code);
    const dateEntry = statusDate?.levels.find((l) => l.level === code);
    const count = dashEntry?.count ?? dateEntry?.count ?? 0;
    const statusLabel =
      dashEntry?.statusLabel ??
      dateEntry?.statusLabel ??
      `Level ${code}`;
    const names = dashEntry?.volcanoNames ?? dateEntry?.volcanoes.map((v) => v.name) ?? [];
    const effectiveMap = new Map(
      (dateEntry?.volcanoes ?? []).map((v) => [v.name.toLowerCase(), v.effectiveDate])
    );

    return {
      level: code,
      statusLabel,
      count,
      volcanoes: names.map((name) => ({
        name,
        effectiveDate: effectiveMap.get(name.toLowerCase()) ?? null,
      })),
    };
  });

  const hasLevelData = Boolean(gunungApiDashboard || statusDate);
  const elevatedLevels = levels.filter(
    (entry) => entry.level >= 3 && entry.volcanoes.length > 0
  );

  return (
    <section
      aria-label="Status aktivitas gunung api dan gempa MAGMA"
      className="flex flex-col justify-between rounded-lg border border-border bg-surface p-5"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-navy">
              Status Aktivitas MAGMA Indonesia
            </h2>
            <p className="mt-0.5 text-[11px] text-muted">
              MAGMA Open API v2 (ESDM) — Gunung Api &amp; Gempabumi Terkini
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="rounded border border-border bg-canvas px-1.5 py-0.5 font-mono text-[10px] font-semibold text-navy">
              {getSourceLabel(combinedStatus.sourceStatus)}
            </span>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="min-h-9 rounded-lg border border-border bg-surface px-2.5 text-[11px] font-semibold text-navy hover:border-primary-strong disabled:opacity-60"
            >
              {isRefreshing ? "..." : "Segarkan"}
            </button>
          </div>
        </div>

        {magmaUnavailable ? (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-status-warn/35 bg-status-warn-soft p-3 text-xs text-status-warn"
          >
            Layer peta MAGMA dimatikan pada skenario uji gangguan. Ketiadaan layer bukan bukti wilayah aman.
          </div>
        ) : null}

        {combinedStatus.isDegraded ? (
          <div
            role={combinedStatus.allUnavailable ? "alert" : "status"}
            className="mt-3 rounded-lg border border-status-warn/35 bg-status-warn-soft p-2.5 text-xs text-status-warn"
          >
            <p className="font-semibold">
              {combinedStatus.notice ?? "Menampilkan snapshot data MAGMA terakhir."}
            </p>
          </div>
        ) : null}

        {isLoading && !hasLevelData && !latestEarthquake ? (
          <div aria-busy="true" className="mt-4 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div className="h-14 animate-pulse rounded-lg bg-canvas" />
              <div className="h-14 animate-pulse rounded-lg bg-canvas" />
              <div className="h-14 animate-pulse rounded-lg bg-canvas" />
              <div className="h-14 animate-pulse rounded-lg bg-canvas" />
            </div>
            <div className="h-16 animate-pulse rounded-lg bg-canvas" />
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            {hasLevelData ? (
              <div className="grid grid-cols-2 gap-2">
                {levels.map((entry) => (
                  <div
                    key={entry.level}
                    className={`rounded-lg border px-3 py-2 ${LEVEL_STYLES[entry.level]}`}
                  >
                    <p className="text-[11px] font-semibold">{entry.statusLabel}</p>
                    <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-navy">
                      {entry.count}{" "}
                      <span className="font-sans text-[11px] font-medium text-ink">
                        gunung
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-border bg-canvas p-3 text-xs text-muted">
                Ringkasan level aktivitas gunung api sementara tidak tersedia.
              </p>
            )}

            {elevatedLevels.length > 0 ? (
              <div className="space-y-2 rounded-lg border border-border bg-canvas p-3 text-xs">
                <p className="font-bold text-navy">
                  Gunung Api Status Siaga / Awas
                </p>
                {elevatedLevels.map((entry) => (
                  <div key={entry.level} className="space-y-1">
                    <MagmaLevelBadge level={LEVEL_TO_ALERT[entry.level]} />
                    <p className="leading-relaxed text-ink">
                      {entry.volcanoes
                        .map((v) =>
                          v.effectiveDate ? `${v.name} (${v.effectiveDate})` : v.name
                        )
                        .join(", ")}
                    </p>
                  </div>
                ))}
              </div>
            ) : hasLevelData ? (
              <p className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-muted">
                Saat ini tidak ada gunung api pada status Level III (Siaga) atau Level IV (Awas).
              </p>
            ) : null}

            {latestEarthquake ? (
              <div className="rounded-lg border border-border bg-canvas p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="font-bold text-navy">Gempa Terkini MAGMA</span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      latestEarthquake.tsunamiPotential
                        ? "border-status-sos/30 bg-status-sos-soft text-status-sos"
                        : "border-border bg-surface text-muted"
                    }`}
                  >
                    {latestEarthquake.tsunamiPotential
                      ? "Berpotensi Tsunami"
                      : "Tidak Berpotensi Tsunami"}
                  </span>
                </div>
                <p className="mt-1 font-mono font-bold text-navy">
                  M{latestEarthquake.magnitude.toFixed(1)} | Kedalaman{" "}
                  {latestEarthquake.depthKm} km
                </p>
                <p className="mt-0.5 text-ink">
                  {latestEarthquake.locationLabel || latestEarthquake.title}
                </p>
                <p className="mt-1 font-mono text-[11px] text-muted">
                  {latestEarthquake.localDatetime} {latestEarthquake.timeZone}
                </p>
              </div>
            ) : null}
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-[11px] text-muted">
        <span className="font-mono">
          {combinedStatus.fetchedAt
            ? `Pembaruan: ${formatTimeWib(combinedStatus.fetchedAt)}`
            : "Menunggu data"}
        </span>
        <Link
          href="/monitoring"
          className="font-semibold text-primary-strong hover:underline"
        >
          Inspeksi Peta Lengkap
        </Link>
      </div>
    </section>
  );
}
