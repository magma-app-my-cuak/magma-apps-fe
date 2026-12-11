"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CloseXIcon } from "@/components/ui/Icons";
import { Select } from "@/components/ui/Select";
import { EmptyPanel } from "@/components/ui/StateViews";
import { SmsDeliveryBadge } from "@/components/ui/StatusBadges";
import { useConsole } from "@/features/console/ConsoleContext";
import { formatTimeWib } from "@/lib/geo/hazardMath";
import type { BroadcastBatchRecord } from "@/types/cuak";

const PAGE_SIZE = 4;

export function BroadcastHistoryView() {
  const { broadcastBatches, updateBroadcastBatch } = useConsole();
  const [statusFilter, setStatusFilter] = useState<"all" | "has_failed" | "clean">("all");
  const [expandedBatchId, setExpandedBatchId] = useState<string | null>(
    broadcastBatches[0]?.id ?? null
  );
  const [resendTargetBatch, setResendTargetBatch] =
    useState<BroadcastBatchRecord | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setResendTargetBatch(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const filteredBatches = useMemo(() => {
    return broadcastBatches.filter((batch) => {
      if (statusFilter === "has_failed") return batch.summary.failed > 0;
      if (statusFilter === "clean") return batch.summary.failed === 0;
      return true;
    });
  }, [broadcastBatches, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredBatches.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginated = filteredBatches.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  function handleConfirmResendFailed() {
    if (!resendTargetBatch) return;

    const updatedRecipients = resendTargetBatch.recipients.map((rec) => {
      if (rec.state !== "failed") return rec;
      return {
        ...rec,
        state: "sent" as const,
        reason: "Dikirim ulang (simulasi) setelah persetujuan operator.",
      };
    });

    const summary = {
      accepted: 0,
      sent: 0,
      delivered: 0,
      failed: 0,
      unknown: 0,
    };
    for (const r of updatedRecipients) {
      summary[r.state] += 1;
    }

    updateBroadcastBatch({
      ...resendTargetBatch,
      summary,
      recipients: updatedRecipients,
    });
    setResendTargetBatch(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy">
            Riwayat &amp; Status Pengiriman Broadcast
          </h1>
          <p className="mt-1 text-sm text-muted">
            Log audit setiap batch SMS simulasi. Pengiriman ulang hanya diizinkan untuk penerima berstatus gagal definitif setelah konfirmasi operator.
          </p>
        </div>

        <Link
          href="/broadcast"
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary-strong px-4 py-2 text-sm font-semibold text-white hover:bg-navy"
        >
          Buat Broadcast Baru
        </Link>
      </div>

      <section className="rounded-lg border border-border bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label
            htmlFor="history-status-filter"
            className="text-xs font-semibold text-navy"
          >
            Filter Hasil Batch
          </label>
          <Select<"all" | "has_failed" | "clean">
            id="history-status-filter"
            value={statusFilter}
            options={[
              { value: "all", label: `Semua Batch (${broadcastBatches.length})` },
              { value: "has_failed", label: "Memiliki Penerima Gagal" },
              { value: "clean", label: "Tanpa Kegagalan" },
            ]}
            onChange={(value) => {
              setStatusFilter(value);
              setCurrentPage(1);
            }}
            className="w-full sm:w-64"
          />
        </div>
      </section>

      {paginated.length === 0 ? (
        <EmptyPanel
          title="Belum ada riwayat batch pada filter ini"
          description="Ubah filter hasil batch atau kirim simulasi broadcast baru."
          actionLabel="Tampilkan Semua Batch"
          onAction={() => setStatusFilter("all")}
        />
      ) : (
        <div className="space-y-4">
          {paginated.map((batch) => {
            const expanded = expandedBatchId === batch.id;
            return (
              <article
                key={batch.id}
                className="rounded-lg border border-border bg-surface p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-primary-strong">
                        {batch.id}
                      </span>
                      <span className="font-mono text-xs text-muted">
                        {formatTimeWib(batch.createdAt)}
                      </span>
                    </div>
                    <h2 className="mt-1 text-base font-bold text-navy">
                      {batch.internalTitle}
                    </h2>
                    <p className="mt-0.5 text-xs text-muted">
                      Wilayah: {batch.regionLabel} | Operator: {batch.operatorName}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {batch.summary.failed > 0 ? (
                      <button
                        type="button"
                        onClick={() => setResendTargetBatch(batch)}
                        className="min-h-11 rounded-lg border border-status-sos/35 bg-status-sos-soft px-3 text-xs font-semibold text-status-sos hover:bg-status-sos hover:text-white"
                      >
                        Kirim Ulang yang Gagal ({batch.summary.failed})
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedBatchId(expanded ? null : batch.id)
                      }
                      className="min-h-11 rounded-lg border border-border px-3 text-xs font-semibold text-navy hover:border-navy"
                    >
                      {expanded ? "Sembunyikan Detail" : "Lihat Penerima"}
                    </button>
                  </div>
                </div>

                <p className="mt-3 rounded-lg border border-border bg-canvas p-3 text-xs text-ink">
                  {batch.messageBody}
                </p>

                <div className="mt-3 flex flex-wrap gap-3 font-mono text-xs">
                  <span className="text-navy">Target: {batch.targetCount}</span>
                  <span className="text-status-warn">
                    Accepted: {batch.summary.accepted}
                  </span>
                  <span className="text-primary-strong">
                    Sent: {batch.summary.sent}
                  </span>
                  <span className="text-status-safe">
                    Delivered: {batch.summary.delivered}
                  </span>
                  <span className="text-status-sos">
                    Failed: {batch.summary.failed}
                  </span>
                  <span className="text-status-stale">
                    Unknown: {batch.summary.unknown}
                  </span>
                </div>

                {expanded ? (
                  <div className="mt-4 overflow-x-auto border-t border-border pt-3">
                    <table className="min-w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-border font-semibold text-navy">
                          <th className="py-2 pr-3">Penerima</th>
                          <th className="px-3 py-2">Nomor</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="py-2 pl-3">Catatan Gateway</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {batch.recipients.map((rec) => (
                          <tr key={rec.recipientId}>
                            <td className="py-2 pr-3 font-semibold text-navy">
                              {rec.displayName}
                            </td>
                            <td className="px-3 py-2 font-mono text-muted">
                              {rec.maskedPhone}
                            </td>
                            <td className="px-3 py-2">
                              <SmsDeliveryBadge state={rec.state} />
                            </td>
                            <td className="py-2 pl-3 text-ink">
                              {rec.reason ?? "-"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </article>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-xs text-muted">
            <span>
              Halaman {safePage} dari {totalPages} ({filteredBatches.length} batch)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="min-h-11 rounded-lg border border-border px-3 font-semibold text-navy disabled:opacity-50"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                className="min-h-11 rounded-lg border border-border px-3 font-semibold text-navy disabled:opacity-50"
              >
                Berikutnya
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Resend Failed-Only Confirmation Modal */}
      {resendTargetBatch ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="resend-modal-title"
            className="w-full max-w-md rounded-lg border border-border bg-surface p-6 shadow-lg"
          >
            <div className="flex items-start justify-between gap-2">
              <h2
                id="resend-modal-title"
                className="text-base font-bold text-navy"
              >
                Konfirmasi Kirim Ulang Penerima Gagal
              </h2>
              <button
                type="button"
                aria-label="Tutup dialog"
                onClick={() => setResendTargetBatch(null)}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-ink"
              >
                <CloseXIcon />
              </button>
            </div>

            <p className="mt-3 text-sm text-ink">
              Hanya <strong>{resendTargetBatch.summary.failed}</strong> penerima berstatus <strong>Failed</strong> pada batch{" "}
              <span className="font-mono font-semibold">
                {resendTargetBatch.id}
              </span>{" "}
              yang akan dikirim ulang. Penerima yang sudah Delivered, Sent, atau Accepted tidak dikirim ganda.
            </p>

            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setResendTargetBatch(null)}
                className="min-h-11 rounded-lg border border-border px-4 text-sm font-semibold text-navy"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmResendFailed}
                className="min-h-11 rounded-lg bg-status-sos px-4 text-sm font-semibold text-white hover:bg-navy"
              >
                Kirim Ulang Gagal Saja
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
