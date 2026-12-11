"use client";

import {
  FreshnessBadge,
  SafetyStatusBadge,
} from "@/components/ui/StatusBadges";
import { formatDistanceKm } from "@/lib/geo/distanceCalc";
import { formatTimeWib } from "@/lib/geo/hazardMath";
import type { MagmaHazardRecord, MemberHazardDistance } from "@/types/cuak";

interface DistancePanelProps {
  distances: MemberHazardDistance[];
  selectedMemberId: string | null;
  selectedHazard: MagmaHazardRecord | null;
  magmaUnavailable: boolean;
  useRadiusFilter: boolean;
  onSelectMember: (memberId: string) => void;
}

export function DistancePanel({
  distances,
  selectedMemberId,
  selectedHazard,
  magmaUnavailable,
  useRadiusFilter,
  onSelectMember,
}: DistancePanelProps) {
  const hasAnySimulated = distances.some(
    (d) => d.isSimulatedGps || d.isSimulatedHazard
  );

  return (
    <section
      aria-label="Jarak deterministik warga ke titik MAGMA"
      className="rounded-lg border border-border bg-surface p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold text-navy">
              Jarak Warga (Simulasi) ke Titik Bahaya
            </h2>
            {hasAnySimulated || !magmaUnavailable ? (
              <span className="rounded-md bg-primary px-2 py-0.5 font-mono text-[11px] font-bold text-obsidian">
                SIMULASI
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-muted">
            {magmaUnavailable
              ? "Feed MAGMA sedang tidak tersedia; jarak ke titik bahaya tidak dapat dihitung."
              : selectedHazard
                ? `Referensi target: ${selectedHazard.title} (diperbarui ${formatTimeWib(selectedHazard.updatedAt)}).`
                : "Dihitung ke titik MAGMA terdekat pada cakupan wilayah aktif."}
          </p>
        </div>
        <span className="font-mono text-xs font-semibold text-navy">
          {distances.length} warga terurut
        </span>
      </div>

      {distances.length === 0 ? (
        <p className="mt-3 rounded-lg border border-border bg-canvas p-3 text-xs text-muted">
          Tidak ada warga pada filter wilayah saat ini untuk dihitung jaraknya.
        </p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {distances.map((item) => {
            const isSelected = item.memberId === selectedMemberId;
            const isSimulatedItem = item.isSimulatedGps || item.isSimulatedHazard;

            return (
              <li key={item.memberId}>
                <button
                  type="button"
                  onClick={() => onSelectMember(item.memberId)}
                  aria-pressed={isSelected}
                  className={`w-full min-h-11 rounded-lg border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    isSelected
                      ? "border-navy bg-primary-soft/50"
                      : "border-border bg-canvas/50 hover:border-navy/50 hover:bg-surface"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold text-navy">
                          {item.displayName}
                        </span>
                        {isSimulatedItem ? (
                          <span className="rounded bg-primary/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-obsidian">
                            SIMULASI
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <SafetyStatusBadge status={item.safetyStatus} />
                        <FreshnessBadge freshness={item.freshness} />
                        {!magmaUnavailable && item.withinRecommendedRadius === true ? (
                          <span className="rounded-md border border-status-sos/30 bg-status-sos-soft px-2 py-0.5 text-[11px] font-semibold text-status-sos">
                            Dalam Radius Rekomendasi
                          </span>
                        ) : null}
                        {!magmaUnavailable && item.withinRecommendedRadius === false ? (
                          <span className="rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-ink">
                            Di Luar Radius Rekomendasi
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="text-right">
                      {magmaUnavailable ? (
                        <p className="text-xs font-semibold text-status-warn">
                          Jarak ke titik MAGMA tidak tersedia
                        </p>
                      ) : !item.hasCoordinates || item.distanceToTargetKm === null ? (
                        <p className="text-xs font-semibold text-status-stale">
                          Tidak dapat dihitung (GPS tidak tersedia)
                        </p>
                      ) : (
                        <>
                          <p className="font-mono text-base font-bold tabular-nums text-navy">
                            {formatDistanceKm(item.distanceToTargetKm)}
                          </p>
                          <p className="text-[11px] text-muted">
                            ke {item.targetHazardTitle?.split(" (")[0] ?? "Titik MAGMA"}
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  {item.freshness === "stale" && item.hasCoordinates ? (
                    <p className="mt-2 rounded border border-status-stale/25 bg-status-stale-soft px-2 py-1 text-[11px] text-status-stale">
                      Dihitung dari koordinat terakhir sebelum &gt;30 menit; warga mungkin sudah berpindah.
                    </p>
                  ) : null}

                  {useRadiusFilter && item.distanceToSelectionCenterKm !== null ? (
                    <p className="mt-2 font-mono text-[11px] text-navy">
                      Jarak ke pusat seleksi operator:{" "}
                      <span className="font-bold">
                        {formatDistanceKm(item.distanceToSelectionCenterKm)}
                      </span>{" "}
                      <span className="font-sans text-muted">
                        (area seleksi, bukan radius bahaya resmi)
                      </span>
                    </p>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
