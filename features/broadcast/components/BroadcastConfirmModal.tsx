"use client";

import { useEffect } from "react";
import { CloseXIcon, SosBeaconIcon } from "@/components/ui/Icons";
import { FreshnessBadge } from "@/components/ui/StatusBadges";
import {
  buildBroadcastPreviewMessage,
  getTargetSummaryRows,
  type TargetAnalysisResult,
} from "@/features/broadcast/broadcastEditorUtils";

interface BroadcastConfirmModalProps {
  open: boolean;
  activeRegionLabel: string;
  targetCount: number;
  segments: number;
  messageBody: string;
  isAiDraft: boolean;
  aiDraftConfirmed: boolean;
  submitting: boolean;
  submitError: string | null;
  onChangeAiDraftConfirmed: (checked: boolean) => void;
  onClose: () => void;
  onConfirmSend: () => void;
}

export function BroadcastConfirmModal({
  open,
  activeRegionLabel,
  targetCount,
  segments,
  messageBody,
  isAiDraft,
  aiDraftConfirmed,
  submitting,
  submitError,
  onChangeAiDraftConfirmed,
  onClose,
  onConfirmSend,
}: BroadcastConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const trimmed = messageBody.trim();
  const previewText = buildBroadcastPreviewMessage(trimmed);
  const confirmDisabled = submitting || (isAiDraft && !aiDraftConfirmed);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-broadcast-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg border border-border bg-surface p-6 shadow-lg"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="confirm-broadcast-title" className="text-lg font-bold text-navy">
            Konfirmasi Pengiriman Batch SMS
          </h2>
          <button
            type="button"
            disabled={submitting}
            aria-label="Tutup dialog konfirmasi"
            onClick={onClose}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-ink hover:bg-canvas disabled:opacity-50"
          >
            <CloseXIcon />
          </button>
        </div>

        <dl className="mt-4 space-y-2 rounded-lg border border-border bg-canvas p-4 text-xs">
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Cakupan Wilayah:</dt>
            <dd className="text-right font-semibold text-navy">
              {activeRegionLabel}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Total Penerima Valid Unik:</dt>
            <dd className="font-mono font-bold text-primary-strong">
              {targetCount} nomor (1 SMS/nomor)
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Estimasi Segmen:</dt>
            <dd className="font-mono text-ink">
              {segments} segmen ({trimmed.length} karakter)
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Asal Draft:</dt>
            <dd className="font-semibold text-navy">
              {isAiDraft ? "Draft AI (Wajib Pengesahan)" : "Manual Operator"}
            </dd>
          </div>
        </dl>

        <div className="mt-4 rounded-lg border border-border bg-surface p-3">
          <p className="text-[11px] font-semibold text-muted">
            Pratinjau Isi SMS:
          </p>
          <p className="mt-1 text-sm text-navy">{previewText}</p>
        </div>

        {isAiDraft ? (
          <label className="mt-4 flex min-h-11 items-start gap-2.5 rounded-lg border border-primary-strong/30 bg-primary-soft p-3 text-xs text-navy">
            <input
              type="checkbox"
              checked={aiDraftConfirmed}
              onChange={(event) => onChangeAiDraftConfirmed(event.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-primary-strong"
            />
            <span>
              Saya telah memeriksa isi draft AI, sumber informasi, dan mengesahkan instruksi sebelum pengiriman.
            </span>
          </label>
        ) : null}

        {submitError ? (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-lg border border-status-sos/30 bg-status-sos-soft p-3 text-xs font-semibold text-status-sos"
          >
            <SosBeaconIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        ) : null}

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="min-h-11 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold text-navy hover:border-navy disabled:opacity-50"
          >
            Batal (Esc)
          </button>
          <button
            type="button"
            disabled={confirmDisabled}
            onClick={onConfirmSend}
            className="min-h-11 rounded-lg bg-status-sos px-5 py-2 text-sm font-semibold text-white hover:bg-navy disabled:opacity-60"
          >
            {submitting
              ? "Mengirim Batch SMS..."
              : "Konfirmasi & Kirim Batch"}
          </button>
        </div>
      </div>
    </div>
  );
}

interface BroadcastTargetPreviewSectionProps {
  targetAnalysis: TargetAnalysisResult;
  includeStaleGps: boolean;
  onToggleIncludeStaleGps: (checked: boolean) => void;
}

export function BroadcastTargetPreviewSection({
  targetAnalysis,
  includeStaleGps,
  onToggleIncludeStaleGps,
}: BroadcastTargetPreviewSectionProps) {
  const summaryRows = getTargetSummaryRows(targetAnalysis);

  return (
    <section className="space-y-4 rounded-lg border border-border bg-surface p-5 lg:col-span-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-navy">1. Preview Target GPS</h2>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-border bg-canvas p-3">
          <p className="text-xs text-muted">Pengguna Unik Wilayah</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-navy">
            {targetAnalysis.totalAreaUsers}
          </p>
        </div>
        <div className="rounded-lg border border-primary-strong/25 bg-primary-soft p-3">
          <p className="text-xs font-semibold text-primary-strong">Nomor Valid Unik</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-primary-strong">
            {targetAnalysis.validUniqueTargets.length}
          </p>
        </div>
      </div>

      <dl className="space-y-2 rounded-lg border border-border bg-canvas p-3 text-xs">
        {summaryRows.map((row) => (
          <div key={row.label} className="flex justify-between gap-2">
            <dt className="text-muted">{row.label}</dt>
            <dd className={`font-mono font-semibold ${row.valueClass}`}>{row.value}</dd>
          </div>
        ))}
      </dl>

      <label className="flex min-h-11 items-start gap-2.5 rounded-lg border border-border bg-surface p-3 text-xs text-ink">
        <input
          type="checkbox"
          checked={includeStaleGps}
          onChange={(e) => onToggleIncludeStaleGps(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-primary-strong"
        />
        <span>
          <strong>Sertakan kelompok GPS basi</strong> (default tidak disertakan karena pengguna mungkin sudah berpindah dari lokasi tersebut).
        </span>
      </label>

      <div>
        <p className="text-xs font-semibold text-navy">
          Daftar Penerima Tersamarkan ({targetAnalysis.validUniqueTargets.length})
        </p>
        {targetAnalysis.validUniqueTargets.length === 0 ? (
          <p className="mt-2 rounded-lg border border-border bg-canvas p-3 text-xs text-muted">
            Tidak ada penerima valid untuk kriteria filter saat ini. Ubah filter wilayah atau aktifkan opsi GPS basi bila diperlukan.
          </p>
        ) : (
          <ul className="mt-2 max-h-60 space-y-2 overflow-y-auto pr-1">
            {targetAnalysis.validUniqueTargets.map((member) => (
              <li
                key={member.userId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-canvas px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-navy">{member.displayName}</p>
                  <p className="font-mono text-muted">{member.maskedPhone}</p>
                </div>
                <FreshnessBadge freshness={member.location.freshness} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
