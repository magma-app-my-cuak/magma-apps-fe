"use client";

import { MagmaLevelBadge } from "@/components/ui/StatusBadges";
import { formatDistanceKm } from "@/lib/geo/distanceCalc";
import type {
  MagmaSourceStatus,
  NearestEarthquakeResult,
  NearestVolcanoResult,
} from "@/types/magma";

interface MyLocationDistancesCardProps {
  nearestVolcano: NearestVolcanoResult | null;
  nearestEarthquake: NearestEarthquakeResult | null;
  volcanoCount: number;
  earthquakeCount: number;
  magmaLoading: boolean;
  volcanoFeedStatus: MagmaSourceStatus;
  earthquakeFeedStatus: MagmaSourceStatus;
  onSelectVolcano?: (code: string) => void;
}

function getVolcanoStatusShort(level: number): string {
  if (level === 4) return "Level IV (Awas)";
  if (level === 3) return "Level III (Siaga)";
  if (level === 2) return "Level II (Waspada)";
  return "Level I (Normal)";
}

export function MyLocationDistancesCard({
  nearestVolcano,
  nearestEarthquake,
  volcanoCount,
  earthquakeCount,
  magmaLoading,
  volcanoFeedStatus,
  earthquakeFeedStatus,
  onSelectVolcano,
}: MyLocationDistancesCardProps) {
  return (
    <div className="rounded-lg border border-border bg-canvas p-3">
      <p className="font-bold text-navy">
        Jarak Haversine ke Titik Bahaya Terdekat
      </p>

      <div className="mt-2 space-y-2">
        <div className="rounded border border-border bg-surface p-2">
          <p className="text-[11px] font-semibold text-muted">
            Gunung Api Terdekat
          </p>
          {magmaLoading && volcanoCount === 0 ? (
            <p className="mt-0.5 text-muted">Menghitung jarak...</p>
          ) : nearestVolcano ? (
            <div className="mt-1 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="font-bold text-navy">
                  G. {nearestVolcano.volcano.name} ({nearestVolcano.volcano.code})
                </span>
                <span className="font-mono font-bold text-primary-strong">
                  Jarak: {formatDistanceKm(nearestVolcano.distanceKm)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <MagmaLevelBadge level={nearestVolcano.volcano.alertLevel} />
                {onSelectVolcano ? (
                  <button
                    type="button"
                    onClick={() => onSelectVolcano(nearestVolcano.volcano.code)}
                    className="min-h-11 rounded border border-border bg-canvas px-3 text-[11px] font-semibold text-navy hover:border-primary-strong"
                  >
                    Detail VAR/VEN (
                    {getVolcanoStatusShort(nearestVolcano.volcano.statusLevel)})
                  </button>
                ) : null}
              </div>
            </div>
          ) : (
            <p className="mt-0.5 text-muted">
              {volcanoFeedStatus === "unavailable"
                ? "Data titik gunung api sementara tidak tersedia"
                : "Tidak ada data gunung api aktif."}
            </p>
          )}
        </div>

        <div className="rounded border border-border bg-surface p-2">
          <p className="text-[11px] font-semibold text-muted">
            Episenter Gempa Terdekat
          </p>
          {magmaLoading && earthquakeCount === 0 ? (
            <p className="mt-0.5 text-muted">Menghitung jarak...</p>
          ) : nearestEarthquake ? (
            <div className="mt-1 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="font-bold text-navy">
                  M{nearestEarthquake.earthquake.magnitude.toFixed(1)} (Kedalaman{" "}
                  {nearestEarthquake.earthquake.depthKm} km)
                </span>
                <span className="font-mono font-bold text-navy">
                  Jarak: {formatDistanceKm(nearestEarthquake.distanceKm)}
                </span>
              </div>
              <p className="text-[11px] text-ink">
                {nearestEarthquake.earthquake.locationLabel ||
                  nearestEarthquake.earthquake.title}
              </p>
              <p className="text-[11px] font-semibold text-muted">
                {nearestEarthquake.earthquake.tsunamiPotential
                  ? "Berpotensi Tsunami"
                  : "Tidak Berpotensi Tsunami"}
              </p>
            </div>
          ) : (
            <p className="mt-0.5 text-muted">
              {earthquakeFeedStatus === "unavailable"
                ? "Data titik gempa sementara tidak tersedia"
                : "Tidak ada data gempabumi terbaru."}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
