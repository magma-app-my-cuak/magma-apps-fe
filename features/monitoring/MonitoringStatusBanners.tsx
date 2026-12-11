"use client";

import type { MagmaCombinedStatus } from "@/features/monitoring/hooks/useMagmaData";
import type { RegionFilterState, WmsLayerLoadState } from "@/types/cuak";
import type {
  MagmaEarthquakeItem,
  MagmaGunungApiDashboardLevel,
  MagmaStatusDateLevel,
} from "@/types/magma";

interface MonitoringStatusBannersProps {
  magmaStatus: MagmaCombinedStatus;
  isRefreshing: boolean;
  onRefreshMagma: () => void;
  magmaUnavailable: boolean;
  hasUnavailableWms: boolean;
  enabledWmsLayers: string[];
  wmsStatusMap: Record<string, WmsLayerLoadState>;
  onRetryWmsLayer: (layerId: string) => void;
  basemapError: boolean;
  dashboardLevels: readonly (MagmaGunungApiDashboardLevel | MagmaStatusDateLevel)[];
  latestEarthquake: MagmaEarthquakeItem | null;
  showSimulatedCitizens: boolean;
  filter: RegionFilterState;
  uniqueFilteredCount: number;
  onUpdateRadiusFilter: (partial: Partial<RegionFilterState>) => void;
  onResetRegionFilter: () => void;
}

export function MonitoringStatusBanners({
  magmaStatus,
  isRefreshing,
  onRefreshMagma,
  magmaUnavailable,
  hasUnavailableWms,
  enabledWmsLayers,
  wmsStatusMap,
  onRetryWmsLayer,
  basemapError,
  dashboardLevels,
  latestEarthquake,
  showSimulatedCitizens,
  filter,
  uniqueFilteredCount,
  onUpdateRadiusFilter,
  onResetRegionFilter,
}: MonitoringStatusBannersProps) {
  return (
    <>
      {magmaStatus.isDegraded ? (
        <div
          role={magmaStatus.allUnavailable ? "alert" : "status"}
          className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5 text-xs ${
            magmaStatus.allUnavailable
              ? "border-status-sos/30 bg-status-sos-soft text-status-sos"
              : "border-status-warn/40 bg-status-warn-soft text-status-warn"
          }`}
        >
          <div>
            <p className="font-bold">
              {magmaStatus.sourceStatus === "stale_rate_limited"
                ? "Batas Permintaan API MAGMA Tercapai (429)"
                : magmaStatus.allUnavailable
                  ? "Feed MAGMA Open API v2 Sementara Tidak Tersedia"
                  : "Menampilkan Data Cache MAGMA Terakhir"}
            </p>
            <p className="mt-0.5 text-ink">
              {magmaStatus.notice ??
                "Ketiadaan atau keterlambatan data tidak berarti wilayah bebas dari bahaya geologi."}
            </p>
          </div>
          <button
            type="button"
            onClick={onRefreshMagma}
            disabled={isRefreshing}
            className="min-h-10 rounded-lg border border-border bg-surface px-3 font-semibold text-navy hover:border-navy disabled:opacity-60"
          >
            Coba Muat Ulang
          </button>
        </div>
      ) : null}

      {magmaUnavailable ? (
        <div
          role="alert"
          className="rounded-lg border border-status-warn/35 bg-status-warn-soft p-4 text-sm text-status-warn"
        >
          <p className="font-bold">Layer peta dimatikan pada skenario uji gangguan</p>
          <p className="mt-1 text-xs text-ink">
            Ketiadaan layer bahaya tidak berarti wilayah aman.
          </p>
        </div>
      ) : hasUnavailableWms ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-warn/35 bg-status-warn-soft p-4 text-sm text-status-warn"
        >
          <div>
            <p className="font-bold">Layer WMS VSI tidak tersedia saat ini</p>
            <p className="mt-1 text-xs text-ink">
              Sebagian layer WMS VSI gagal dimuat. Ketiadaan layer bukan bukti wilayah aman; data titik MAGMA dan cek lokasi tetap dapat digunakan.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              enabledWmsLayers.forEach((id) => {
                if (wmsStatusMap[id] === "unavailable") onRetryWmsLayer(id);
              })
            }
            className="min-h-11 rounded-lg border border-status-warn/40 bg-surface px-3 text-xs font-semibold text-status-warn hover:border-navy hover:text-navy"
          >
            Muat Ulang WMS
          </button>
        </div>
      ) : null}

      {basemapError ? (
        <div
          role="status"
          className="rounded-lg border border-status-stale/30 bg-status-stale-soft px-4 py-2.5 text-xs text-status-stale"
        >
          Tile basemap CARTO sedang tidak dapat dijangkau. Data titik MAGMA dan cek koordinat tetap aktif.
        </div>
      ) : null}

      {dashboardLevels.length > 0 || latestEarthquake ? (
        <section
          aria-label="Ringkasan status aktivitas MAGMA Indonesia"
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          {dashboardLevels.map((lvl) => (
            <div
              key={lvl.level}
              className="rounded-lg border border-border bg-surface px-3.5 py-2.5"
            >
              <p className="text-[11px] font-semibold text-muted">{lvl.statusLabel}</p>
              <p className="mt-0.5 font-mono text-lg font-bold text-navy">
                {lvl.count}{" "}
                <span className="font-sans text-xs font-medium text-ink">gunung api</span>
              </p>
            </div>
          ))}
          {latestEarthquake ? (
            <div className="rounded-lg border border-border bg-surface px-3.5 py-2.5">
              <p className="text-[11px] font-semibold text-muted">Gempa Terkini MAGMA</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-navy">
                M{latestEarthquake.magnitude.toFixed(1)} | Kedalaman {latestEarthquake.depthKm} km
              </p>
              <p
                className="truncate text-[11px] text-ink"
                title={latestEarthquake.locationLabel}
              >
                {latestEarthquake.locationLabel}
              </p>
            </div>
          ) : null}
        </section>
      ) : null}

      {showSimulatedCitizens ? (
        <>
          <section className="rounded-lg border border-border bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded bg-primary px-1.5 py-0.5 font-mono text-[10px] font-bold text-obsidian">
                  SIMULASI
                </span>
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs font-semibold text-navy">
                  <input
                    type="checkbox"
                    checked={filter.useRadiusFilter}
                    onChange={(e) =>
                      onUpdateRadiusFilter({ useRadiusFilter: e.target.checked })
                    }
                    className="h-4 w-4 accent-primary-strong"
                  />
                  <span>Aktifkan Radius Seleksi Operator</span>
                </label>

                <label htmlFor="operator-radius-km" className="sr-only">
                  Radius seleksi operator dalam kilometer
                </label>
                <input
                  id="operator-radius-km"
                  type="range"
                  min={2}
                  max={25}
                  step={1}
                  disabled={!filter.useRadiusFilter}
                  value={filter.radiusKm}
                  onChange={(e) =>
                    onUpdateRadiusFilter({ radiusKm: Number(e.target.value) })
                  }
                  className="accent-primary-strong disabled:opacity-50"
                />
                <span className="font-mono text-xs font-bold text-navy">
                  {filter.radiusKm} km
                </span>
              </div>

              <p className="text-xs font-medium text-muted">
                Area seleksi operator (simulasi), bukan radius bahaya resmi
              </p>
            </div>
          </section>

          {uniqueFilteredCount === 0 ? (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-sm"
            >
              <div>
                <p className="font-semibold text-navy">
                  Tidak ada marker GPS warga (simulasi) pada filter ini
                </p>
                <p className="text-xs text-muted">
                  Sesuaikan filter wilayah atau radius seleksi untuk melihat contoh warga simulasi.
                </p>
              </div>
              <button
                type="button"
                onClick={onResetRegionFilter}
                className="min-h-11 rounded-lg bg-primary-strong px-4 text-xs font-semibold text-white transition hover:bg-navy"
              >
                Reset Filter
              </button>
            </div>
          ) : null}
        </>
      ) : null}
    </>
  );
}
