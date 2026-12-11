"use client";

import Link from "next/link";
import { useMemo } from "react";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "@/components/ui/StateViews";
import {
  FreshnessBadge,
  GeoRiskBadge,
  SafetyStatusBadge,
} from "@/components/ui/StatusBadges";
import { useConsole } from "@/features/console/ConsoleContext";
import { SIMULATED_MAGMA_HAZARDS } from "@/lib/data/simulationDataset";
import {
  calculateMemberHazardDistances,
  formatDistanceKm,
} from "@/lib/geo/distanceCalc";
import { formatTimeWib, matchesRegionFilter } from "@/lib/geo/hazardMath";

export function FamilyDetailView({ familyId }: { familyId: string }) {
  const { scopedFamilies, filter, operator, faultMode, resetRegionFilter } =
    useConsole();

  const familyView = scopedFamilies.find((item) => item.circle.id === familyId);
  const magmaUnavailable = faultMode === "magma_down";

  const operatorHazards = useMemo(
    () =>
      SIMULATED_MAGMA_HAZARDS.filter((h) =>
        operator.allowedKabupatenIds.includes(h.kabupatenId)
      ),
    [operator.allowedKabupatenIds]
  );

  const distanceByMemberId = useMemo(() => {
    if (!familyView) return new Map();
    const rows = calculateMemberHazardDistances(
      familyView.visibleMembers,
      operatorHazards,
      { magmaUnavailable }
    );
    return new Map(rows.map((row) => [row.memberId, row]));
  }, [familyView, operatorHazards, magmaUnavailable]);

  if (faultMode === "loading") {
    return <LoadingPanel label="Memuat detail anggota Family Circle..." />;
  }

  if (faultMode === "error") {
    return (
      <ErrorPanel
        title="Gagal memuat detail keluarga"
        message="Data anggota tidak dapat diambil pada skenario uji error."
        onRetry={resetRegionFilter}
      />
    );
  }

  if (!familyView) {
    return (
      <EmptyPanel
        title="Family Circle tidak ditemukan atau di luar cakupan izin"
        description="Sesuai aturan privasi wilayah, operator hanya dapat membuka detail keluarga yang memiliki anggota dalam wilayah tugasnya."
        actionLabel="Reset Filter"
        onAction={resetRegionFilter}
      />
    );
  }

  const { circle, visibleMembers, derivedStatus } = familyView;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/families"
            className="inline-flex min-h-9 items-center text-xs font-semibold text-primary-strong hover:underline"
          >
            &larr; Kembali ke Daftar Family Circle
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-navy">{circle.name}</h1>
            <SafetyStatusBadge status={derivedStatus} />
          </div>
          <p className="mt-1 font-mono text-xs text-muted">
            Kode Grup: {circle.code} | Basis Wilayah: {circle.homeKecamatanName}
          </p>
        </div>

        <Link
          href="/broadcast"
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary-strong px-4 py-2 text-sm font-semibold text-white transition hover:bg-navy"
        >
          Siapkan Broadcast Wilayah
        </Link>
      </div>

      {/* Privacy & MVP Status Constraint Notice (FR-03.4 & FR-03.5) */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-lg border border-border bg-surface p-4 text-xs text-ink">
          <p className="font-bold text-navy">Aturan Pembaruan Status (MVP)</p>
          <p className="mt-1">
            Status keselamatan (Aman, SOS, Belum Konfirmasi) berasal langsung dari aplikasi mobile warga. Operator tidak dapat menandai warga aman atau menutup SOS secara sepihak dari web.
          </p>
        </div>

        {circle.hasOutOfScopeMembers ? (
          <div className="rounded-lg border border-status-warn/30 bg-status-warn-soft p-4 text-xs text-status-warn">
            <p className="font-bold">
              {circle.outOfScopeCount} anggota berada di luar wilayah izin operator
            </p>
            <p className="mt-1 text-ink">
              Detail anggota di luar wilayah akses disembunyikan untuk privasi. Keluarga ini tidak dapat dinyatakan aman penuh tanpa cakupan lengkap.
            </p>
          </div>
        ) : (
          <div className="rounded-lg border border-border bg-surface p-4 text-xs text-ink">
            <p className="font-bold text-navy">Cakupan Anggota Lengkap</p>
            <p className="mt-1">
              Seluruh {visibleMembers.length} anggota dalam grup ini berada di dalam wilayah akses operator Anda.
            </p>
          </div>
        )}
      </div>

      {/* Member Cards */}
      <section aria-label="Daftar anggota dalam cakupan izin" className="space-y-3">
        <h2 className="text-base font-bold text-navy">
          Anggota Terpantau ({visibleMembers.length})
        </h2>

        <div className="grid gap-4 md:grid-cols-2">
          {visibleMembers.map((member) => {
            const insideCurrentFilter = matchesRegionFilter(
              member,
              filter,
              operator.allowedKabupatenIds
            );
            const dist = distanceByMemberId.get(member.id);

            return (
              <article
                key={member.id}
                className="rounded-lg border border-border bg-surface p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-navy">
                      {member.displayName}
                    </h3>
                    <p className="mt-0.5 font-mono text-xs text-muted">
                      Kontak: {member.maskedPhone ?? "Tidak tersedia"}
                    </p>
                  </div>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                      insideCurrentFilter
                        ? "border-primary-strong/25 bg-primary-soft text-primary-strong"
                        : "border-border bg-canvas text-muted"
                    }`}
                  >
                    {insideCurrentFilter
                      ? "Di Dalam Filter Aktif"
                      : "Di Luar Filter Aktif (Tetap Dalam Izin)"}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  <SafetyStatusBadge status={member.safetyStatus} />
                  <FreshnessBadge freshness={member.location.freshness} />
                  <GeoRiskBadge risk={member.geoRisk} />
                </div>

                <dl className="mt-3 grid gap-1.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Lokasi Terakhir:</dt>
                    <dd className="text-right font-medium text-ink">
                      {member.location.locationLabel}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Koordinat &amp; Akurasi:</dt>
                    <dd className="font-mono text-ink">
                      {member.location.latitude !== null &&
                      member.location.longitude !== null
                        ? `${member.location.latitude.toFixed(4)}, ${member.location.longitude.toFixed(4)} (±${member.location.accuracyMeters ?? "?"}m)`
                        : "Tidak tersedia"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Waktu GPS / Check-in:</dt>
                    <dd className="font-mono text-ink">
                      {formatTimeWib(
                        member.checkInAt ?? member.location.recordedAt
                      )}
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-start justify-between gap-2 border-t border-border pt-1.5">
                    <dt className="text-muted">Jarak ke Titik MAGMA Terdekat:</dt>
                    <dd className="text-right">
                      {magmaUnavailable ? (
                        <span className="font-semibold text-status-warn">
                          Jarak ke titik MAGMA tidak tersedia
                        </span>
                      ) : !dist ||
                        !dist.hasCoordinates ||
                        dist.distanceToNearestKm === null ? (
                        <span className="font-semibold text-status-stale">
                          Tidak dapat dihitung (GPS tidak tersedia)
                        </span>
                      ) : (
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <span className="font-mono font-bold text-navy">
                              {formatDistanceKm(dist.distanceToNearestKm)}
                            </span>
                            {dist.isSimulatedGps || dist.isSimulatedHazard ? (
                              <span className="rounded bg-primary px-1.5 py-0.5 font-mono text-[10px] font-bold text-obsidian">
                                SIMULASI
                              </span>
                            ) : null}
                          </div>
                          <p className="text-[11px] text-muted">
                            ke {dist.nearestHazardTitle?.split(" (")[0] ?? "Titik MAGMA"}
                            {dist.withinRecommendedRadius === true
                              ? " (Dalam Radius Rekomendasi)"
                              : ""}
                          </p>
                          {dist.freshness === "stale" ? (
                            <p className="text-[11px] font-medium text-status-stale">
                              Lokasi Basi (&gt;30m) — koordinat terakhir mungkin sudah berubah.
                            </p>
                          ) : null}
                        </div>
                      )}
                    </dd>
                  </div>
                  {member.exposedHazardTitle ? (
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted">Paparan Geohazard:</dt>
                      <dd className="text-right font-semibold text-primary-strong">
                        {member.exposedHazardTitle}
                      </dd>
                    </div>
                  ) : null}
                </dl>

                {member.checkInNote ? (
                  <p className="mt-3 rounded-lg border border-border bg-canvas p-2.5 text-xs text-ink">
                    Pesan check-in: {member.checkInNote}
                  </p>
                ) : null}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
