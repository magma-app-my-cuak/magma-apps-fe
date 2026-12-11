"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Select, type SelectOption } from "@/components/ui/Select";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "@/components/ui/StateViews";
import { SafetyStatusBadge } from "@/components/ui/StatusBadges";
import { useConsole } from "@/features/console/ConsoleContext";
import {
  formatTimeWib,
  getFamilyPriorityWeight,
  getLatestTimestamp,
} from "@/lib/geo/hazardMath";

type FamilyStatusFilter = "all" | "sos" | "unconfirmed" | "safe" | "stale";

const PAGE_SIZE = 4;

export function FamiliesView({
  initialStatus = "all",
}: {
  initialStatus?: FamilyStatusFilter;
}) {
  const {
    filteredFamilies,
    faultMode,
    resetRegionFilter,
    activeRegionLabel,
  } = useConsole();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<FamilyStatusFilter>(initialStatus);
  const [currentPage, setCurrentPage] = useState(1);

  const sortedAndFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return [...filteredFamilies]
      .filter((entry) => {
        if (q) {
          const matchesQuery =
            entry.circle.name.toLowerCase().includes(q) ||
            entry.circle.code.toLowerCase().includes(q) ||
            entry.circle.homeKecamatanName.toLowerCase().includes(q);
          if (!matchesQuery) return false;
        }

        if (statusFilter === "stale") {
          return entry.staleCount > 0;
        }
        if (statusFilter !== "all") {
          return entry.derivedStatus === statusFilter;
        }
        return true;
      })
      .sort((a, b) => {
        const diff =
          getFamilyPriorityWeight(a.derivedStatus) -
          getFamilyPriorityWeight(b.derivedStatus);
        if (diff !== 0) return diff;
        return b.staleCount - a.staleCount;
      });
  }, [filteredFamilies, searchQuery, statusFilter]);

  if (faultMode === "loading") {
    return <LoadingPanel label="Memuat daftar Family Circle sesuai cakupan wilayah..." />;
  }

  if (faultMode === "error") {
    return (
      <ErrorPanel
        title="Gagal memuat daftar Family Circle"
        message="Layanan data keluarga tidak merespons pada skenario uji."
        onRetry={resetRegionFilter}
      />
    );
  }

  const statusOptions: SelectOption<FamilyStatusFilter>[] = [
    { value: "all", label: `Semua Status (${filteredFamilies.length})` },
    { value: "sos", label: "SOS Aktif" },
    { value: "unconfirmed", label: "Belum Terkonfirmasi" },
    { value: "safe", label: "Aman Terkonfirmasi" },
    { value: "stale", label: "Memiliki GPS Basi / Kosong" },
  ];

  const totalPages = Math.max(
    1,
    Math.ceil(sortedAndFiltered.length / PAGE_SIZE)
  );
  const safePage = Math.min(currentPage, totalPages);
  const paginated = sortedAndFiltered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy">
          Monitoring Family Circle
        </h1>
        <p className="mt-1 text-sm text-muted">
          Urutan prioritas otomatis menampilkan keluarga dengan <strong>SOS aktif</strong> terlebih dahulu, lalu <strong>belum terkonfirmasi</strong>. Cakupan: {activeRegionLabel}.
        </p>
      </div>

      {/* Filters */}
      <section className="rounded-lg border border-border bg-surface p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="flex-1">
            <label
              htmlFor="family-search"
              className="block text-xs font-semibold text-navy"
            >
              Cari ID atau Nama Family Circle
            </label>
            <input
              id="family-search"
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Contoh: FC-LMJ-01 atau Pronojiwo"
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-navy placeholder:text-muted"
            />
          </div>

          <div>
            <label
              htmlFor="family-status-filter"
              className="block text-xs font-semibold text-navy"
            >
              Filter Status Keluarga
            </label>
            <Select<FamilyStatusFilter>
              id="family-status-filter"
              value={statusFilter}
              options={statusOptions}
              onChange={(value) => {
                setStatusFilter(value);
                setCurrentPage(1);
              }}
              className="mt-1 w-full md:w-60"
            />
          </div>
        </div>
      </section>

      {paginated.length === 0 ? (
        <EmptyPanel
          title="Tidak ada Family Circle yang cocok"
          description="Ubah kata kunci pencarian, status filter, atau reset filter wilayah global."
          actionLabel="Reset Semua Filter"
          onAction={() => {
            setSearchQuery("");
            setStatusFilter("all");
            setCurrentPage(1);
            resetRegionFilter();
          }}
        />
      ) : (
        <section className="rounded-lg border border-border bg-surface p-5">
          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-semibold text-navy">
                  <th className="py-2.5 pr-4">Family Circle</th>
                  <th className="px-3 py-2.5">Status Keluarga</th>
                  <th className="px-3 py-2.5">Terpantau</th>
                  <th className="px-3 py-2.5 text-status-sos">SOS</th>
                  <th className="px-3 py-2.5 text-status-warn">Belum</th>
                  <th className="px-3 py-2.5 text-status-safe">Aman</th>
                  <th className="px-3 py-2.5 text-status-stale">GPS Basi</th>
                  <th className="px-3 py-2.5">Update Terakhir</th>
                  <th className="py-2.5 pl-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paginated.map((entry) => (
                  <tr key={entry.circle.id} className="hover:bg-canvas/70">
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-navy">{entry.circle.name}</p>
                      <p className="font-mono text-xs text-muted">
                        {entry.circle.code} ({entry.circle.homeKecamatanName})
                      </p>
                      {entry.circle.hasOutOfScopeMembers ? (
                        <p className="mt-1 text-[11px] font-semibold text-status-warn">
                          Sebagian anggota di luar cakupan izin (tidak dapat dianggap aman penuh).
                        </p>
                      ) : null}
                    </td>
                    <td className="px-3 py-3">
                      <SafetyStatusBadge status={entry.derivedStatus} />
                    </td>
                    <td className="px-3 py-3 font-mono text-xs tabular-nums">
                      {entry.visibleMembers.length} anggota
                    </td>
                    <td className="px-3 py-3 font-mono font-bold tabular-nums text-status-sos">
                      {entry.sosCount}
                    </td>
                    <td className="px-3 py-3 font-mono font-semibold tabular-nums text-status-warn">
                      {entry.unconfirmedCount}
                    </td>
                    <td className="px-3 py-3 font-mono font-semibold tabular-nums text-status-safe">
                      {entry.safeCount}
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
                        Detail Anggota
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted">
            <span>
              Halaman {safePage} dari {totalPages} ({sortedAndFiltered.length} Family Circle)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="min-h-11 rounded-lg border border-border px-3 font-semibold text-navy hover:border-navy disabled:opacity-50"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                className="min-h-11 rounded-lg border border-border px-3 font-semibold text-navy hover:border-navy disabled:opacity-50"
              >
                Berikutnya
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
