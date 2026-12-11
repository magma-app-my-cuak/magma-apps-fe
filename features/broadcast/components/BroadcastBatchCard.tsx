"use client";

import { RefreshSpinIcon, ShieldCheckIcon, SosBeaconIcon } from "@/components/ui/Icons";
import { SmsDeliveryBadge } from "@/components/ui/StatusBadges";
import {
  BROADCAST_CATEGORY_LABELS,
  GATEWAY_MODE_META,
} from "@/features/broadcast/broadcastEditorUtils";
import { formatTimeWib } from "@/lib/geo/hazardMath";
import type { BroadcastBatchRecord } from "@/types/cuak";

interface BroadcastBatchCardProps {
  batch: BroadcastBatchRecord;
  expanded: boolean;
  polling: boolean;
  pollError?: string | null;
  onToggleExpand: () => void;
  onPollStatus: (batchId: string) => void;
  onOpenResendModal: (batch: BroadcastBatchRecord) => void;
}

export function BroadcastBatchCard({
  batch,
  expanded,
  polling,
  pollError,
  onToggleExpand,
  onPollStatus,
  onOpenResendModal,
}: BroadcastBatchCardProps) {
  const gatewayMeta = GATEWAY_MODE_META[batch.gatewayMode];
  const isLiveGateway = batch.gatewayMode === "httpsms_live";

  return (
    <article className="rounded-lg border border-border bg-surface p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-primary-strong">
              {batch.id}
            </span>
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${gatewayMeta.badgeClass}`}
            >
              {gatewayMeta.label}
            </span>
            <span className="rounded-md border border-border bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink">
              {BROADCAST_CATEGORY_LABELS[batch.category]}
            </span>
            {batch.isAiDraft ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-navy/20 bg-canvas px-2 py-0.5 text-[11px] font-semibold text-navy">
                <ShieldCheckIcon className="h-3 w-3 shrink-0 text-primary-strong" />
                <span>Draft AI</span>
              </span>
            ) : null}
            <span className="font-mono text-xs text-muted">
              {formatTimeWib(batch.createdAt)}
            </span>
          </div>
          <h2 className="mt-1.5 text-base font-bold text-navy">
            {batch.internalTitle}
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Wilayah: {batch.regionLabel} | Operator: {batch.operatorName}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {isLiveGateway ? (
            <button
              type="button"
              disabled={polling}
              onClick={() => onPollStatus(batch.id)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-navy bg-surface px-3 text-xs font-semibold text-navy transition hover:bg-navy hover:text-white disabled:opacity-50"
            >
              <RefreshSpinIcon
                className={`h-3.5 w-3.5 ${polling ? "animate-spin" : ""}`}
              />
              <span>
                {polling ? "Memeriksa..." : "Perbarui Status Gateway"}
              </span>
            </button>
          ) : null}

          {batch.summary.failed > 0 ? (
            <button
              type="button"
              onClick={() => onOpenResendModal(batch)}
              className="min-h-11 rounded-lg border border-status-sos/35 bg-status-sos-soft px-3 text-xs font-semibold text-status-sos hover:bg-status-sos hover:text-white"
            >
              Kirim Ulang yang Gagal ({batch.summary.failed})
            </button>
          ) : null}

          <button
            type="button"
            onClick={onToggleExpand}
            className="min-h-11 rounded-lg border border-border px-3 text-xs font-semibold text-navy hover:border-navy"
          >
            {expanded ? "Sembunyikan Detail" : "Lihat Penerima"}
          </button>
        </div>
      </div>

      {pollError ? (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-lg border border-status-warn/35 bg-status-warn-soft p-3 text-xs text-status-warn"
        >
          <SosBeaconIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Pembaruan status gateway gagal (status terakhir dipertahankan):{" "}
            {pollError}
          </span>
        </div>
      ) : null}

      <p className="mt-3 rounded-lg border border-border bg-canvas p-3 text-xs text-ink">
        {batch.messageBody}
      </p>

      <div className="mt-3 flex flex-wrap gap-3 font-mono text-xs">
        <span className="text-navy">Target: {batch.targetCount}</span>
        <span className="text-status-warn">
          Accepted: {batch.summary.accepted}
        </span>
        <span className="text-primary-strong">Sent: {batch.summary.sent}</span>
        <span className="text-status-safe">
          Delivered: {batch.summary.delivered}
        </span>
        <span className="text-status-sos">Failed: {batch.summary.failed}</span>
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
                <th className="px-3 py-2">Gateway ID</th>
                <th className="px-3 py-2">Dicek Pada</th>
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
                  <td className="px-3 py-2 font-mono text-ink">
                    {rec.gatewayMessageId ?? "-"}
                  </td>
                  <td className="px-3 py-2 font-mono text-muted">
                    {rec.statusCheckedAt
                      ? formatTimeWib(rec.statusCheckedAt)
                      : "-"}
                  </td>
                  <td className="py-2 pl-3 text-ink">{rec.reason ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </article>
  );
}

export function LatestBatchSummaryCard({ batch }: { batch: BroadcastBatchRecord }) {
  const gatewayMeta = GATEWAY_MODE_META[batch.gatewayMode];
  const metrics = [
    { label: "Queued / Accepted", value: batch.summary.accepted, color: "text-status-warn" },
    { label: "Sent (Gateway)", value: batch.summary.sent, color: "text-primary-strong" },
    { label: "Delivered", value: batch.summary.delivered, color: "text-status-safe" },
    { label: "Failed", value: batch.summary.failed, color: "text-status-sos" },
    { label: "Unknown", value: batch.summary.unknown, color: "text-status-stale" },
  ];

  return (
    <section className="rounded-lg border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-navy">
              Ringkasan Batch Terakhir: {batch.id}
            </h2>
            <span
              className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${gatewayMeta.badgeClass}`}
            >
              {gatewayMeta.label}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-muted">
            {batch.internalTitle} | {batch.regionLabel} | {formatTimeWib(batch.createdAt)}
          </p>
        </div>
        <span className="rounded-md border border-border bg-canvas px-2.5 py-1 font-mono text-xs font-semibold text-navy">
          {batch.targetCount} target unik
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-5">
        {metrics.map((metric) => (
          <div key={metric.label} className="rounded-lg border border-border bg-canvas p-3">
            <p className="text-xs text-muted">{metric.label}</p>
            <p className={`mt-1 font-mono text-xl font-bold ${metric.color}`}>
              {metric.value}
            </p>
          </div>
        ))}
      </div>

      <p className="mt-3 text-xs text-muted">
        Catatan audit: status Accepted atau Sent berarti diterima/diteruskan oleh gateway httpSMS, bukan bukti SMS telah sampai ke perangkat penerima.
      </p>

      <div className="mt-4 overflow-x-auto">
        <table className="min-w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border font-semibold text-navy">
              <th className="py-2 pr-3">Penerima</th>
              <th className="px-3 py-2">Nomor</th>
              <th className="px-3 py-2">Status Pengiriman</th>
              <th className="py-2 pl-3">Keterangan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {batch.recipients.map((rec) => (
              <tr key={rec.recipientId}>
                <td className="py-2.5 pr-3 font-semibold text-navy">{rec.displayName}</td>
                <td className="px-3 py-2.5 font-mono text-muted">{rec.maskedPhone}</td>
                <td className="px-3 py-2.5">
                  <SmsDeliveryBadge state={rec.state} />
                </td>
                <td className="py-2.5 pl-3 text-ink">{rec.reason ?? "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
