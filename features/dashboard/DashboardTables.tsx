"use client";

import Link from "next/link";
import { SafetyStatusBadge } from "@/components/ui/StatusBadges";
import type { ScopedFamilyView } from "@/features/console/ConsoleContext";
import {
  formatTimeWib,
  getFamilyPriorityWeight,
  getLatestTimestamp,
  getUniqueMembers,
} from "@/lib/geo/hazardMath";
import type {
  FamilyMemberRecord,
  KabupatenOption,
  RegionFilterState,
} from "@/types/cuak";

interface DashboardTablesProps {
  allowedRegions: KabupatenOption[];
  filter: RegionFilterState;
  filteredMembers: FamilyMemberRecord[];
  filteredFamilies: ScopedFamilyView[];
  onSelectKecamatan: (kabupatenId: string, kecamatanId: string) => void;
}

export function DashboardTables({
  allowedRegions,
  filter,
  filteredMembers,
  filteredFamilies,
  onSelectKecamatan,
}: DashboardTablesProps) {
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
    <>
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
          {kecamatanRows.length === 0 ? (
            <p className="rounded-lg border border-border bg-canvas p-4 text-xs text-muted">
              Tidak ada kecamatan dalam cakupan filter wilayah saat ini.
            </p>
          ) : (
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
                  <tr key={row.kecamatanId} className="hover:bg-canvas">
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
                        onClick={() =>
                          onSelectKecamatan(row.kabupatenId, row.kecamatanId)
                        }
                        className="inline-flex min-h-11 items-center rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-navy hover:border-primary-strong hover:text-primary-strong"
                      >
                        Pilih Kecamatan
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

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
          {priorityFamilies.length === 0 ? (
            <p className="rounded-lg border border-border bg-canvas p-4 text-xs text-muted">
              Tidak ada Family Circle pada filter wilayah saat ini.
            </p>
          ) : (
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
                  <tr key={entry.circle.id} className="hover:bg-canvas">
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
          )}
        </div>
      </section>
    </>
  );
}
