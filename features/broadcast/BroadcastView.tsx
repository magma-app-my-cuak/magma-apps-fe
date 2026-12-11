"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  BroadcastWaveIcon,
  CloseXIcon,
  SosBeaconIcon,
} from "@/components/ui/Icons";
import { ErrorPanel, LoadingPanel } from "@/components/ui/StateViews";
import { FreshnessBadge, SmsDeliveryBadge } from "@/components/ui/StatusBadges";
import { useConsole } from "@/features/console/ConsoleContext";
import { apiClient } from "@/lib/api/client";
import { normalizeApiError } from "@/lib/api/errors";
import { BROADCAST_TEMPLATES } from "@/lib/data/simulationDataset";
import { computeSmsSegments, formatTimeWib } from "@/lib/geo/hazardMath";
import type {
  BroadcastBatchRecord,
  BroadcastCategory,
  FamilyMemberRecord,
} from "@/types/cuak";

export function BroadcastView() {
  const {
    uniqueFilteredMembers,
    filter,
    activeRegionLabel,
    faultMode,
    resetRegionFilter,
    broadcastBatches,
    addBroadcastBatch,
  } = useConsole();

  const [includeStaleGps, setIncludeStaleGps] = useState(false);
  const [simulateGatewayOffline, setSimulateGatewayOffline] = useState(false);
  const [category, setCategory] = useState<BroadcastCategory>("hazard_info");
  const [internalTitle, setInternalTitle] = useState(
    BROADCAST_TEMPLATES.hazard_info.defaultTitle
  );
  const [messageBody, setMessageBody] = useState(
    BROADCAST_TEMPLATES.hazard_info.body
  );

  const scopeFingerprint = `${activeRegionLabel}|${filter.useRadiusFilter}|${filter.radiusKm}|${includeStaleGps}|${faultMode}`;
  const [confirmedFingerprint, setConfirmedFingerprint] =
    useState(scopeFingerprint);

  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [latestBatch, setLatestBatch] = useState<BroadcastBatchRecord | null>(
    broadcastBatches[0] ?? null
  );

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setReviewModalOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const targetAnalysis = useMemo(() => {
    let excludedUnavailableGps = 0;
    let excludedNoPhoneOrConsent = 0;
    let staleCount = 0;
    let duplicatePhoneCount = 0;

    const seenPhones = new Set<string>();
    const validUniqueTargets: FamilyMemberRecord[] = [];

    for (const member of uniqueFilteredMembers) {
      if (member.location.freshness === "unavailable") {
        excludedUnavailableGps += 1;
        continue;
      }

      if (member.location.freshness === "stale") {
        staleCount += 1;
        if (!includeStaleGps) {
          continue;
        }
      }

      if (!member.maskedPhone || !member.hasSmsConsent) {
        excludedNoPhoneOrConsent += 1;
        continue;
      }

      if (seenPhones.has(member.maskedPhone)) {
        duplicatePhoneCount += 1;
        continue;
      }

      seenPhones.add(member.maskedPhone);
      validUniqueTargets.push(member);
    }

    return {
      totalAreaUsers: uniqueFilteredMembers.length,
      validUniqueTargets,
      excludedUnavailableGps,
      excludedNoPhoneOrConsent,
      staleCount,
      duplicatePhoneCount,
    };
  }, [uniqueFilteredMembers, includeStaleGps]);

  if (faultMode === "loading") {
    return <LoadingPanel label="Menghitung preview target SMS berdasarkan GPS terakhir..." />;
  }

  if (faultMode === "error") {
    return (
      <ErrorPanel
        title="Gagal memuat preview target broadcast"
        message="Layanan penentuan target tidak tersedia pada skenario uji error."
        onRetry={resetRegionFilter}
      />
    );
  }

  const previewExpired = confirmedFingerprint !== scopeFingerprint;
  const trimmedMessage = messageBody.trim();
  const segments = computeSmsSegments(trimmedMessage);
  const canOpenReview =
    !previewExpired &&
    targetAnalysis.validUniqueTargets.length > 0 &&
    internalTitle.trim().length >= 3 &&
    trimmedMessage.length >= 10 &&
    !submitting;

  function applyTemplate(nextCategory: BroadcastCategory) {
    setCategory(nextCategory);
    setInternalTitle(BROADCAST_TEMPLATES[nextCategory].defaultTitle);
    setMessageBody(BROADCAST_TEMPLATES[nextCategory].body);
  }

  async function handleConfirmSend() {
    if (submitting || previewExpired) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const { data } = await apiClient.post<{ batch: BroadcastBatchRecord }>(
        "/broadcast",
        {
          internalTitle: internalTitle.trim(),
          category,
          messageBody: trimmedMessage,
          regionLabel: filter.useRadiusFilter
            ? `${activeRegionLabel} (Radius ${filter.radiusKm} km)`
            : activeRegionLabel,
          recipientIds: targetAnalysis.validUniqueTargets.map((m) => m.userId),
          includeStaleGps,
          simulateGatewayOffline,
        }
      );

      addBroadcastBatch(data.batch);
      setLatestBatch(data.batch);
      setReviewModalOpen(false);
    } catch (error: unknown) {
      const normalized = normalizeApiError(
        error,
        "Gagal mengirim batch simulasi SMS."
      );
      setSubmitError(normalized.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy">
            Broadcast SMS Berbasis Lokasi (Manual)
          </h1>
          <p className="mt-1 text-sm text-muted">
            Cakupan aktif: <span className="font-semibold text-ink">{activeRegionLabel}</span>
            {filter.useRadiusFilter ? ` (Radius seleksi ${filter.radiusKm} km)` : ""}. Nomor yang sama otomatis dide-duplikasi menjadi 1 SMS per batch.
          </p>
        </div>

        <Link
          href="/broadcast/history"
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold text-navy hover:border-navy"
        >
          Lihat Riwayat Broadcast
        </Link>
      </div>

      {/* Preview Expiration Alert */}
      {previewExpired ? (
        <section
          role="alert"
          className="flex flex-col gap-3 rounded-lg border border-status-warn/35 bg-status-warn-soft p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <h2 className="text-sm font-bold text-status-warn">
              Preview target kedaluwarsa karena cakupan filter berubah
            </h2>
            <p className="mt-0.5 text-xs text-ink">
              Perbarui preview target sebelum tombol kirim diaktifkan kembali agar jumlah penerima sesuai filter terbaru.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmedFingerprint(scopeFingerprint)}
            className="min-h-11 shrink-0 rounded-lg bg-status-warn px-4 py-2 text-xs font-semibold text-white hover:bg-navy"
          >
            Perbarui Preview Target
          </button>
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Left Column: Target Preview */}
        <section className="space-y-4 rounded-lg border border-border bg-surface p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-navy">1. Preview Target GPS</h2>
            <span className="rounded-md bg-primary px-2 py-0.5 font-mono text-[11px] font-bold text-obsidian">
              ALLOWLIST DEMO
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-border bg-canvas p-3">
              <p className="text-xs text-muted">Pengguna Unik Wilayah</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-navy">
                {targetAnalysis.totalAreaUsers}
              </p>
            </div>
            <div className="rounded-lg border border-primary-strong/25 bg-primary-soft p-3">
              <p className="text-xs font-semibold text-primary-strong">
                Nomor Valid Unik
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-primary-strong">
                {targetAnalysis.validUniqueTargets.length}
              </p>
            </div>
          </div>

          <dl className="space-y-2 rounded-lg border border-border bg-canvas p-3 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Tanpa nomor / tanpa izin SMS:</dt>
              <dd className="font-mono font-semibold text-ink">
                {targetAnalysis.excludedNoPhoneOrConsent} dikecualikan
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Lokasi GPS tidak tersedia:</dt>
              <dd className="font-mono font-semibold text-ink">
                {targetAnalysis.excludedUnavailableGps} dikecualikan
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Duplikat nomor sama dide-duplikasi:</dt>
              <dd className="font-mono font-semibold text-ink">
                {targetAnalysis.duplicatePhoneCount} digabung
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Warga dengan GPS basi (&gt;30m):</dt>
              <dd className="font-mono font-semibold text-status-stale">
                {targetAnalysis.staleCount} ditemukan
              </dd>
            </div>
          </dl>

          <label className="flex min-h-11 items-start gap-2.5 rounded-lg border border-border bg-surface p-3 text-xs text-ink">
            <input
              type="checkbox"
              checked={includeStaleGps}
              onChange={(e) => setIncludeStaleGps(e.target.checked)}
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
                      <p className="font-semibold text-navy">
                        {member.displayName}
                      </p>
                      <p className="font-mono text-muted">{member.maskedPhone}</p>
                    </div>
                    <FreshnessBadge freshness={member.location.freshness} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Right Column: Manual SMS Editor */}
        <section className="space-y-4 rounded-lg border border-border bg-surface p-5 lg:col-span-3">
          <h2 className="text-base font-bold text-navy">
            2. Editor Pesan Manual (Tanpa AI)
          </h2>

          <div>
            <span className="block text-xs font-semibold text-navy">
              Template Dasar Siap Pakai
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {(Object.keys(BROADCAST_TEMPLATES) as BroadcastCategory[]).map(
                (key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => applyTemplate(key)}
                    className={`min-h-11 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      category === key
                        ? "border-primary-strong bg-primary-soft text-primary-strong"
                        : "border-border bg-surface text-ink hover:bg-canvas"
                    }`}
                  >
                    {BROADCAST_TEMPLATES[key].label}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="broadcast-title"
                className="block text-xs font-semibold text-navy"
              >
                Judul Internal Batch
              </label>
              <input
                id="broadcast-title"
                type="text"
                maxLength={80}
                value={internalTitle}
                onChange={(e) => setInternalTitle(e.target.value)}
                placeholder="Judul catatan internal operator"
                className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-navy"
              />
            </div>

            <div>
              <label
                htmlFor="broadcast-category"
                className="block text-xs font-semibold text-navy"
              >
                Kategori Pesan
              </label>
              <select
                id="broadcast-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as BroadcastCategory)}
                className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-navy"
              >
                {(Object.keys(BROADCAST_TEMPLATES) as BroadcastCategory[]).map(
                  (key) => (
                    <option key={key} value={key}>
                      {BROADCAST_TEMPLATES[key].label}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="broadcast-body"
                className="block text-xs font-semibold text-navy"
              >
                Isi Pesan SMS (Mode Demo otomatis diawali [SIMULASI CUAK])
              </label>
              <span className="font-mono text-xs text-muted">
                {trimmedMessage.length} karakter | Estimasi {segments} segmen SMS
              </span>
            </div>
            <textarea
              id="broadcast-body"
              rows={5}
              maxLength={459}
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              placeholder="[SIMULASI CUAK] Tulis instruksi singkat dan jelas..."
              className="mt-1.5 w-full rounded-lg border border-border bg-surface p-3 text-sm text-navy"
            />
          </div>

          <label className="flex min-h-11 items-center gap-2.5 rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-ink">
            <input
              type="checkbox"
              checked={simulateGatewayOffline}
              onChange={(e) => setSimulateGatewayOffline(e.target.checked)}
              className="h-4 w-4 accent-primary-strong"
            />
            <span>
              Uji mode gateway httpSMS offline (menghasilkan status failed jujur tanpa mengklaim terkirim).
            </span>
          </label>

          {submitError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-status-sos/30 bg-status-sos-soft p-3 text-xs text-status-sos"
            >
              <SosBeaconIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <p className="text-xs text-muted">
              Pengiriman aktual hanya dijalankan setelah dialog konfirmasi eksplisit.
            </p>
            <button
              type="button"
              disabled={!canOpenReview}
              onClick={() => {
                setSubmitError(null);
                setReviewModalOpen(true);
              }}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary-strong px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-navy disabled:opacity-50"
            >
              <BroadcastWaveIcon className="h-4 w-4" />
              <span>Review &amp; Konfirmasi Kirim</span>
            </button>
          </div>
        </section>
      </div>

      {/* Latest Batch Status Summary (FR-05.1 & FR-05.2) */}
      {latestBatch ? (
        <section className="rounded-lg border border-border bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-navy">
                Ringkasan Batch Terakhir: {latestBatch.id}
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                {latestBatch.internalTitle} | {latestBatch.regionLabel} |{" "}
                {formatTimeWib(latestBatch.createdAt)}
              </p>
            </div>
            <span className="rounded-md border border-border bg-canvas px-2.5 py-1 font-mono text-xs font-semibold text-navy">
              {latestBatch.targetCount} target unik
            </span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-5">
            <div className="rounded-lg border border-border bg-canvas p-3">
              <p className="text-xs text-muted">Queued / Accepted</p>
              <p className="mt-1 font-mono text-xl font-bold text-status-warn">
                {latestBatch.summary.accepted}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-canvas p-3">
              <p className="text-xs text-muted">Sent (Gateway)</p>
              <p className="mt-1 font-mono text-xl font-bold text-primary-strong">
                {latestBatch.summary.sent}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-canvas p-3">
              <p className="text-xs text-muted">Delivered</p>
              <p className="mt-1 font-mono text-xl font-bold text-status-safe">
                {latestBatch.summary.delivered}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-canvas p-3">
              <p className="text-xs text-muted">Failed</p>
              <p className="mt-1 font-mono text-xl font-bold text-status-sos">
                {latestBatch.summary.failed}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-canvas p-3">
              <p className="text-xs text-muted">Unknown</p>
              <p className="mt-1 font-mono text-xl font-bold text-status-stale">
                {latestBatch.summary.unknown}
              </p>
            </div>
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
                {latestBatch.recipients.map((rec) => (
                  <tr key={rec.recipientId}>
                    <td className="py-2.5 pr-3 font-semibold text-navy">
                      {rec.displayName}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-muted">
                      {rec.maskedPhone}
                    </td>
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
      ) : null}

      {/* Confirmation Modal */}
      {reviewModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-broadcast-title"
            className="w-full max-w-lg rounded-lg border border-border bg-surface p-6 shadow-lg"
          >
            <div className="flex items-start justify-between gap-3">
              <h2
                id="confirm-broadcast-title"
                className="text-lg font-bold text-navy"
              >
                Konfirmasi Pengiriman Batch SMS (Simulasi)
              </h2>
              <button
                type="button"
                aria-label="Tutup dialog konfirmasi"
                onClick={() => setReviewModalOpen(false)}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-ink hover:bg-canvas"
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
                  {targetAnalysis.validUniqueTargets.length} nomor (1 SMS/nomor)
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Estimasi Segmen:</dt>
                <dd className="font-mono text-ink">
                  {segments} segmen ({trimmedMessage.length} karakter)
                </dd>
              </div>
            </dl>

            <div className="mt-4 rounded-lg border border-border bg-surface p-3">
              <p className="text-[11px] font-semibold text-muted">
                Pratinjau Isi SMS:
              </p>
              <p className="mt-1 text-sm text-navy">
                {trimmedMessage.startsWith("[SIMULASI CUAK]")
                  ? trimmedMessage
                  : `[SIMULASI CUAK] ${trimmedMessage}`}
              </p>
            </div>

            {submitError ? (
              <p className="mt-3 text-xs font-semibold text-status-sos">
                {submitError}
              </p>
            ) : null}

            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setReviewModalOpen(false)}
                className="min-h-11 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold text-navy hover:border-navy disabled:opacity-50"
              >
                Batal (Esc)
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmSend}
                className="min-h-11 rounded-lg bg-status-sos px-5 py-2 text-sm font-semibold text-white hover:bg-navy disabled:opacity-60"
              >
                {submitting
                  ? "Mengirim Batch Simulasi..."
                  : "Konfirmasi & Kirim Batch"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
