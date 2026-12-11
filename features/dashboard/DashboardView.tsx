"use client";

import Link from "next/link";
import {
  HistoryClockIcon,
  ShieldCheckIcon,
  SosBeaconIcon,
  UnconfirmedQuestionIcon,
} from "@/components/ui/Icons";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "@/components/ui/StateViews";
import { useConsole } from "@/features/console/ConsoleContext";
import { DashboardOverviewMap } from "@/features/dashboard/DashboardOverviewMap";
import { DashboardTables } from "@/features/dashboard/DashboardTables";
import { MagmaStatusSummaryCard } from "@/features/dashboard/MagmaStatusSummaryCard";
import { useMagmaData } from "@/features/monitoring/hooks/useMagmaData";
import { useMyLocationCheck } from "@/features/monitoring/hooks/useMyLocationCheck";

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

  const magma = useMagmaData();
  const locationCheck = useMyLocationCheck();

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

  if (faultMode === "empty") {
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy">
            Overview Keselamatan Wilayah
          </h1>
          <p className="mt-1 text-sm text-muted">
            Cakupan aktif:{" "}
            <span className="font-semibold text-ink">{activeRegionLabel}</span>.
            Statistik dihitung berdasarkan lokasi GPS terakhir yang diizinkan (data simulasi).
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
              <p className="mt-1 font-mono text-lg font-bold text-navy">{sosUsers} warga</p>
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
              <p className="mt-1 font-mono text-lg font-bold text-navy">{safeUsers} warga</p>
            </div>
          </div>
        </section>

        <MagmaStatusSummaryCard
          gunungApiDashboard={magma.gunungApiDashboard}
          statusDate={magma.statusDate}
          latestEarthquake={magma.latestEarthquake}
          combinedStatus={magma.combinedStatus}
          isLoading={magma.isLoading}
          isRefreshing={magma.isRefreshing}
          magmaUnavailable={faultMode === "magma_down"}
          onRefresh={magma.refresh}
        />
      </div>

      <DashboardOverviewMap
        members={uniqueFilteredMembers}
        hazards={scopedHazards}
        filter={filter}
        magmaUnavailable={faultMode === "magma_down"}
        onResetFilter={resetRegionFilter}
        magma={magma}
        locationCheck={locationCheck}
      />

      <DashboardTables
        allowedRegions={allowedRegions}
        filter={filter}
        filteredMembers={filteredMembers}
        filteredFamilies={filteredFamilies}
        onSelectKecamatan={(kabId, kecId) => {
          setKabupatenId(kabId);
          setKecamatanId(kecId);
        }}
      />
    </div>
  );
}
