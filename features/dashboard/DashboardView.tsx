"use client";

import Link from "next/link";
import {
  HistoryClockIcon,
  ShieldCheckIcon,
  SosBeaconIcon,
  UnconfirmedQuestionIcon,
} from "@/components/ui/Icons";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "@/components/ui/StateViews";
import { SafetyStatusBadge } from "@/components/ui/StatusBadges";
import { useConsole } from "@/features/console/ConsoleContext";
import {
  getFamilyPriorityWeight,
  getLatestTimestamp,
  getUniqueMembers,
  formatTimeWib,
} from "@/lib/geo/hazardMath";

export function DashboardView() {
  const {
    allowedRegions,
    filter,
    setKecamatanId,
    setKabupatenId,
    resetRegionFilter,
    faultMode,
    refreshNow,
    uniqueFilteredMembers,
    filteredMembers,
    filteredFamilies,
    scopedHazards,
    activeRegionLabel,
  } = useConsole();

  if (faultMode === "loading") {
    return (
      <LoadingPanel label="Memuat statistik keselamatan wilayah dan ringkasan Family Circle..." />
    );
  }

  if (faultMode === "error") {
    return (
      <ErrorPanel
        title="Gagal memuat ringkasan statistik wilayah"
        message="Backend bersama tidak merespons pada skenario uji. Angka KPI sengaja tidak ditampilkan agar tidak memalsukan data keselamatan."
        onRetry={resetRegionFilter}
      />
    );
  }

  if (faultMode === "empty" || uniqueFilteredMembers.length === 0) {
    return (
      <EmptyPanel
        title="Belum ada pengguna di wilayah terpilih"
        description={`Tidak ditemukan data warga atau Family Circle untuk filter "${activeRegionLabel}".`}
        actionLabel="Reset Filter Wilayah"
        onAction={resetRegionFilter}
      />
    );
  }

  const totalUniqueUsers = uniqueFilteredMembers.length;
  const totalUniqueFamilies = filteredFamilies.length;
  const sosUsers = uniqueFilteredMembers.filter(
    (m) => m.safetyStatus === "sos"
  ).length;
  const unconfirmedUsers = uniqueFilteredMembers.filter(
    (m) => m.safetyStatus === "unconfirmed"
  ).length;
  const safeUsers = uniqueFilteredMembers.filter(
    (m) => m.safetyStatus === "safe"
  ).length;
  const staleOrUnavailableUsers = uniqueFilteredMembers.filter(
    (m) => m.location.freshness !== "current"
  ).length;

  const pct = (value: number) =>
    totalUniqueUsers === 0 ? 0 : Math.round((value / totalUniqueUsers) * 100);

  const visibleRegions = allowedRegions.filter(
    (kab) => filter.kabupatenId === "all" || kab.id === filter.kabupatenId
  );

  const kecamatanRows = visibleRegions.flatMap((kab) =>
    kab.kecamatan
      .filter(
        (kec) => filter.kecamatanId === "all" || kec.id === filter.kecamatanId
      )
      .map((kec) => {
        const membersInKec = getUniqueMembers(
          filteredMembers.filter((m) => m.location.kecamatanId === kec.id)
        );
        const familiesInKec = filteredFamilies.filter((entry) =>
          entry.visibleMembers.some((m) => m.location.kecamatanId === kec.id)
        );

        return {
          kabupatenId: kab.id,
          kabupatenName: kab.name,
          kecamatanId: kec.id,
          kecamatanName: kec.name,
          familyCount: familiesInKec.length,
          userCount: membersInKec.length,
          safeCount: membersInKec.filter((m) => m.safetyStatus === "safe").length,
          sosCount: membersInKec.filter((m) => m.safetyStatus === "sos").length,
          unconfirmedCount: membersInKec.filter(
            (m) => m.safetyStatus === "unconfirmed"
          ).length,
          staleCount: membersInKec.filter(
            (m) => m.location.freshness !== "current"
          ).length,
        };
      })
  );

  const priorityFamilies = [...filteredFamilies]
    .sort((a, b) => {
      const weightDiff =
        getFamilyPriorityWeight(a.derivedStatus) -
        getFamilyPriorityWeight(b.derivedStatus);
      if (weightDiff !== 0) return weightDiff;
      return b.staleCount - a.staleCount;
    })
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy">
            Overview Keselamatan Wilayah
          </h1>
          <p className="mt-1 text-sm text-muted">
            Cakupan aktif: <span className="font-semibold text-ink">{activeRegionLabel}</span>. Statistik dihitung berdasarkan lokasi GPS terakhir yang diizinkan (data simulasi).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/monitoring"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold text-navy transition hover:border-navy"
          >
            Buka Peta MAGMA
          </Link>
          <Link
            href="/broadcast"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary-strong px-4 py-2 text-sm font-semibold text-white transition hover:bg-navy"
          >
            Siapkan Broadcast SMS
          </Link>
        </div>
      </div>

      {/* Focal Priority Callout */}
      {sosUsers > 0 ? (
        <section
          aria-label="Perhatian prioritas SOS"
          className="flex flex-col gap-3 rounded-lg border border-status-sos/30 bg-status-sos-soft p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <SosBeaconIcon className="mt-0.5 h-5 w-5 shrink-0 text-status-sos" />
            <div>
              <h2 className="text-sm font-bold text-status-sos">
                Perhatian Prioritas: {sosUsers} pengguna berstatus SOS aktif dan {unconfirmedUsers} belum terkonfirmasi
              </h2>
              <p className="mt-0.5 text-xs text-ink">
                Status SOS tetap dipertahankan meskipun GPS sudah basi (&gt;30 menit) hingga ditangani di aplikasi mobile.
              </p>
            </div>
          </div>
          <Link
            href="/families?status=sos"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-status-sos px-4 py-2 text-xs font-semibold text-white transition hover:bg-navy"
          >
            Lihat Daftar Prioritas
          </Link>
        </section>
      ) : null}

      {/* KPI Row: 5 exclusive/unique counts + 1 separate non-exclusive freshness metric */}
      <section aria-label="Ringkasan KPI wilayah" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <article className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs font-semibold text-muted">Family Circle Unik</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-navy">
            {totalUniqueFamilies}
          </p>
          <p className="mt-1 text-xs text-muted">Grup terpantau di filter</p>
        </article>

        <article className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs font-semibold text-muted">Pengguna Unik</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-navy">
            {totalUniqueUsers}
          </p>
          <p className="mt-1 text-xs text-muted">Anggota multi-grup dihitung 1x</p>
        </article>

        <article className="rounded-lg border border-status-sos/25 bg-surface p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-status-sos">
            <SosBeaconIcon className="h-3.5 w-3.5 shrink-0" />
            <span>SOS Aktif</span>
          </div>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-status-sos">
            {sosUsers}
          </p>
          <p className="mt-1 text-xs text-muted">{pct(sosUsers)}% dari pengguna unik</p>
        </article>

        <article className="rounded-lg border border-status-warn/25 bg-surface p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-status-warn">
            <UnconfirmedQuestionIcon className="h-3.5 w-3.5 shrink-0" />
            <span>Belum Konfirmasi</span>
          </div>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-status-warn">
            {unconfirmedUsers}
          </p>
          <p className="mt-1 text-xs text-muted">
            {pct(unconfirmedUsers)}% belum ada respons
          </p>
        </article>

        <article className="rounded-lg border border-status-safe/25 bg-surface p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-status-safe">
            <ShieldCheckIcon className="h-3.5 w-3.5 shrink-0" />
            <span>Aman Terkonfirmasi</span>
          </div>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-status-safe">
            {safeUsers}
          </p>
          <p className="mt-1 text-xs text-muted">{pct(safeUsers)}% check-in valid</p>
        </article>

        <article className="rounded-lg border border-status-stale/25 bg-status-stale-soft p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-status-stale">
            <HistoryClockIcon className="h-3.5 w-3.5 shrink-0" />
            <span>Lokasi Basi / Kosong</span>
          </div>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-status-stale">
            {staleOrUnavailableUsers}
          </p>
          <p className="mt-1 text-xs text-status-stale">
            Indikator terpisah (dapat tumpang tindih)
          </p>
        </article>
      </section>

      {/* Distribution Question Chart + Active MAGMA Layer Summary */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-lg border border-border bg-surface p-5 lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-navy">
                Bagaimana proporsi status keselamatan dari {totalUniqueUsers} pengguna unik?
              </h2>
              <p className="mt-1 text-xs text-muted">
                Ketiga kategori eksklusif berikut berjumlah tepat {sosUsers + unconfirmedUsers + safeUsers} pengguna unik.
              </p>
            </div>
            <button
              type="button"
              onClick={refreshNow}
              className="min-h-11 rounded-lg border border-border px-3 text-xs font-semibold text-navy hover:border-navy"
            >
              Perbarui Hitungan
            </button>
          </div>

          <div
            role="img"
            aria-label={`Distribusi status: ${sosUsers} SOS Aktif, ${unconfirmedUsers} Belum Konfirmasi, ${safeUsers} Aman Terkonfirmasi`}
            className="mt-5 flex h-7 w-full overflow-hidden rounded-lg border border-border bg-canvas"
          >
            {sosUsers > 0 ? (
              <div
                style={{ width: `${(sosUsers / totalUniqueUsers) * 100}%` }}
                className="bg-status-sos"
                title={`SOS Aktif: ${sosUsers}`}
              />
            ) : null}
            {unconfirmedUsers > 0 ? (
              <div
                style={{ width: `${(unconfirmedUsers / totalUniqueUsers) * 100}%` }}
                className="bg-status-warn"
                title={`Belum Konfirmasi: ${unconfirmedUsers}`}
              />
            ) : null}
            {safeUsers > 0 ? (
              <div
                style={{ width: `${(safeUsers / totalUniqueUsers) * 100}%` }}
                className="bg-status-safe"
                title={`Aman Terkonfirmasi: ${safeUsers}`}
              />
            ) : null}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-status-sos/20 bg-status-sos-soft p-3">
              <div className="flex items-center justify-between text-xs font-semibold text-status-sos">
                <span>SOS Aktif</span>
                <span className="font-mono">{pct(sosUsers)}%</span>
              </div>
              <p className="mt-1 font-mono text-lg font-bold text-navy">
                {sosUsers} warga
              </p>
            </div>
            <div className="rounded-lg border border-status-warn/20 bg-status-warn-soft p-3">
              <div className="flex items-center justify-between text-xs font-semibold text-status-warn">
                <span>Belum Konfirmasi</span>
                <span className="font-mono">{pct(unconfirmedUsers)}%</span>
              </div>
              <p className="mt-1 font-mono text-lg font-bold text-navy">
                {unconfirmedUsers} warga
              </p>
            </div>
            <div className="rounded-lg border border-status-safe/20 bg-status-safe-soft p-3">
              <div className="flex items-center justify-between text-xs font-semibold text-status-safe">
                <span>Aman Terkonfirmasi</span>
                <span className="font-mono">{pct(safeUsers)}%</span>
              </div>
              <p className="mt-1 font-mono text-lg font-bold text-navy">
                {safeUsers} warga
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-surface p-5">
          <h2 className="text-base font-bold text-navy">
            Konteks Bahaya MAGMA (Simulasi)
          </h2>
          {faultMode === "magma_down" ? (
            <div className="mt-3 rounded-lg border border-status-warn/30 bg-status-warn-soft p-3 text-xs text-status-warn">
              Data bahaya MAGMA tidak tersedia pada mode uji gangguan. Monitoring keluarga dan broadcast tetap dapat digunakan.
            </div>
          ) : scopedHazards.length === 0 ? (
            <p className="mt-3 text-sm text-muted">
              Tidak ada layer bahaya simulasi untuk filter wilayah saat ini.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {scopedHazards.map((hazard) => (
                <li
                  key={hazard.id}
                  className="rounded-lg border border-border bg-canvas p-3"
                >
                  <p className="text-xs font-bold text-navy">{hazard.title}</p>
                  <p className="mt-1 text-xs text-ink">{hazard.summary}</p>
                  <p className="mt-1.5 font-mono text-[11px] text-muted">
                    {hazard.sourceLabel} ({formatTimeWib(hazard.updatedAt)})
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Kecamatan Breakdown Table */}
      <section className="rounded-lg border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-navy">
              Ringkasan Kondisi per Kecamatan
            </h2>
            <p className="mt-1 text-xs text-muted">
              Satu Family Circle dapat muncul di lebih dari satu kecamatan jika anggotanya tersebar (subtotal kecamatan tidak selalu dapat dijumlahkan).
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs font-semibold text-navy">
                <th className="py-2.5 pr-4">Kecamatan</th>
                <th className="px-3 py-2.5">Keluarga</th>
                <th className="px-3 py-2.5">Pengguna Unik</th>
                <th className="px-3 py-2.5 text-status-sos">SOS</th>
                <th className="px-3 py-2.5 text-status-warn">Belum Konfirmasi</th>
                <th className="px-3 py-2.5 text-status-safe">Aman</th>
                <th className="px-3 py-2.5 text-status-stale">GPS Basi/Kosong</th>
                <th className="py-2.5 pl-3 text-right">Fokus Wilayah</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {kecamatanRows.map((row) => (
                <tr key={row.kecamatanId} className="hover:bg-canvas/70">
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-navy">{row.kecamatanName}</p>
                    <p className="text-xs text-muted">{row.kabupatenName}</p>
                  </td>
                  <td className="px-3 py-3 font-mono tabular-nums">{row.familyCount}</td>
                  <td className="px-3 py-3 font-mono tabular-nums">{row.userCount}</td>
                  <td className="px-3 py-3 font-mono font-bold tabular-nums text-status-sos">
                    {row.sosCount}
                  </td>
                  <td className="px-3 py-3 font-mono font-semibold tabular-nums text-status-warn">
                    {row.unconfirmedCount}
                  </td>
                  <td className="px-3 py-3 font-mono font-semibold tabular-nums text-status-safe">
                    {row.safeCount}
                  </td>
                  <td className="px-3 py-3 font-mono tabular-nums text-status-stale">
                    {row.staleCount}
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setKabupatenId(row.kabupatenId);
                        setKecamatanId(row.kecamatanId);
                      }}
                      className="min-h-11 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-navy hover:border-primary-strong hover:text-primary-strong"
                    >
                      Pilih Kecamatan
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Priority Families Table */}
      <section className="rounded-lg border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-navy">
            Antrean Prioritas Family Circle
          </h2>
          <Link
            href="/families"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-strong hover:underline"
          >
            Semua Family Circle
          </Link>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs font-semibold text-navy">
                <th className="py-2.5 pr-4">Family Circle</th>
                <th className="px-3 py-2.5">Status Ringkas</th>
                <th className="px-3 py-2.5">Terpantau</th>
                <th className="px-3 py-2.5">Lokasi Basi</th>
                <th className="px-3 py-2.5">Update Terakhir</th>
                <th className="py-2.5 pl-3 text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {priorityFamilies.map((entry) => (
                <tr key={entry.circle.id} className="hover:bg-canvas/70">
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-navy">{entry.circle.name}</p>
                    <p className="font-mono text-xs text-muted">
                      {entry.circle.code} ({entry.circle.homeKecamatanName})
                    </p>
                  </td>
                  <td className="px-3 py-3">
                    <SafetyStatusBadge status={entry.derivedStatus} />
                  </td>
                  <td className="px-3 py-3 font-mono text-xs">
                    {entry.visibleMembers.length} anggota
                    {entry.circle.hasOutOfScopeMembers
                      ? ` (+${entry.circle.outOfScopeCount} luar izin)`
                      : ""}
                  </td>
                  <td className="px-3 py-3 font-mono tabular-nums text-status-stale">
                    {entry.staleCount}
                  </td>
                  <td className="px-3 py-3 font-mono text-xs text-muted">
                    {formatTimeWib(
                      getLatestTimestamp(entry.circle, entry.visibleMembers)
                    )}
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <Link
                      href={`/families/${entry.circle.id}`}
                      className="inline-flex min-h-11 items-center rounded-lg border border-border px-3 text-xs font-semibold text-navy hover:border-primary-strong hover:text-primary-strong"
                    >
                      Buka Detail
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
