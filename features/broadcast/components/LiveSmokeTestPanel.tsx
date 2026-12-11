"use client";

import { useState } from "react";
import {
  BroadcastWaveIcon,
  RefreshSpinIcon,
  ShieldCheckIcon,
  SosBeaconIcon,
} from "@/components/ui/Icons";
import { SmsDeliveryBadge } from "@/components/ui/StatusBadges";
import {
  ALLOWLISTED_SMOKE_TEST_MASKED,
  ALLOWLISTED_SMOKE_TEST_NUMBER,
  SMOKE_TEST_EXACT_MESSAGE,
  createClientRequestId,
  validateSmokeTestInput,
} from "@/features/broadcast/broadcastEditorUtils";
import {
  pollBatchStatus,
  sendBroadcast,
  toBroadcastServiceError,
} from "@/features/broadcast/services/broadcastAiService";
import { formatTimeWib } from "@/lib/geo/hazardMath";
import type { BroadcastBatchRecord } from "@/types/cuak";

interface LiveSmokeTestPanelProps {
  activeRegionLabel: string;
  smokeTestBatch: BroadcastBatchRecord | null;
  onBatchSynced: (batch: BroadcastBatchRecord) => void;
}

export function LiveSmokeTestPanel({
  activeRegionLabel,
  smokeTestBatch,
  onBatchSynced,
}: LiveSmokeTestPanelProps) {
  const [confirmed, setConfirmed] = useState(false);
  const [sending, setSending] = useState(false);
  const [polling, setPolling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  const [pendingRequestId, setPendingRequestId] = useState<string | null>(null);

  const primaryRecipient = smokeTestBatch?.recipients[0] ?? null;

  async function handleSendSmokeTest() {
    if (sending || !confirmed) return;

    const validation = validateSmokeTestInput(
      ALLOWLISTED_SMOKE_TEST_NUMBER,
      SMOKE_TEST_EXACT_MESSAGE
    );
    if (!validation.valid) {
      setError(validation.reason ?? "Permintaan uji terbatas tidak valid.");
      return;
    }

    const requestId = pendingRequestId ?? createClientRequestId();
    setPendingRequestId(requestId);
    setSending(true);
    setError(null);
    setPollError(null);

    try {
      const batch = await sendBroadcast({
        internalTitle: "Uji Terbatas httpSMS Gateway (Allowlist Tunggal)",
        category: "checkin_request",
        messageBody: SMOKE_TEST_EXACT_MESSAGE,
        regionLabel: activeRegionLabel,
        recipientIds: [],
        includeStaleGps: false,
        smokeTest: true,
        smokeTestPhone: ALLOWLISTED_SMOKE_TEST_NUMBER,
        clientRequestId: requestId,
      });

      onBatchSynced(batch);
      setConfirmed(false);
      setPendingRequestId(null);
    } catch (err: unknown) {
      const normalized = toBroadcastServiceError(
        err,
        "Gagal mengirim uji terbatas ke gateway httpSMS."
      );
      setError(normalized.message);
    } finally {
      setSending(false);
    }
  }

  async function handlePollStatus() {
    if (!smokeTestBatch || polling) return;
    setPolling(true);
    setPollError(null);

    try {
      const result = await pollBatchStatus(smokeTestBatch.id);
      onBatchSynced(result.batch);
      if (result.pollError) {
        setPollError(result.pollError);
      }
    } catch (err: unknown) {
      const normalized = toBroadcastServiceError(
        err,
        "Gagal memperbarui status gateway httpSMS."
      );
      setPollError(normalized.message);
    } finally {
      setPolling(false);
    }
  }

  return (
    <section
      aria-labelledby="smoke-test-heading"
      className="space-y-4 rounded-lg border border-navy/25 bg-surface p-5"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="smoke-test-heading"
              className="text-base font-bold text-navy"
            >
              Uji Terbatas httpSMS Gateway (Allowlist Tunggal)
            </h2>
            <span className="inline-flex items-center gap-1 rounded-md border border-status-safe/30 bg-status-safe-soft px-2 py-0.5 text-xs font-semibold text-status-safe">
              <ShieldCheckIcon className="h-3.5 w-3.5 shrink-0" />
              <span>Allowlist Terkunci</span>
            </span>
          </div>
          <p className="mt-1 text-xs text-muted">
            Khusus pengujian konektivitas gateway httpSMS ke satu nomor terizinkan. Pengiriman SMS live ke nomor simulasi atau warga umum diblokir otomatis oleh server.
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3 rounded-lg border border-border bg-canvas p-4 text-xs">
          <dl className="space-y-2">
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-muted">Nomor Tujuan Allowlist:</dt>
              <dd className="font-mono font-bold text-navy">
                {ALLOWLISTED_SMOKE_TEST_MASKED}
              </dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-muted">Kunci Idempotensi:</dt>
              <dd className="font-mono text-ink">
                {pendingRequestId ?? "Dibuat otomatis saat kirim"}
              </dd>
            </div>
          </dl>

          <div className="rounded-md border border-border bg-surface p-3">
            <p className="text-[11px] font-semibold text-muted">
              Pesan Uji Terstandar (Tidak Dapat Diubah):
            </p>
            <p className="mt-1 text-xs font-medium text-navy">
              {SMOKE_TEST_EXACT_MESSAGE}
            </p>
          </div>

          <label className="flex min-h-11 items-start gap-2.5 rounded-lg border border-border bg-surface p-3 text-xs text-navy">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-primary-strong"
            />
            <span>
              Saya mengonfirmasi pengiriman 1 SMS uji sistem ke nomor allowlist{" "}
              <span className="font-mono font-semibold">
                {ALLOWLISTED_SMOKE_TEST_MASKED}
              </span>{" "}
              melalui gateway httpSMS.
            </span>
          </label>

          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-status-sos/30 bg-status-sos-soft p-3 text-xs text-status-sos"
            >
              <SosBeaconIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <button
            type="button"
            disabled={!confirmed || sending}
            onClick={handleSendSmokeTest}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-strong disabled:opacity-50 sm:w-auto"
          >
            <BroadcastWaveIcon className="h-4 w-4" />
            <span>
              {sending
                ? "Mengirim Uji httpSMS..."
                : "Kirim 1 SMS Uji Terbatas"}
            </span>
          </button>
        </div>

        <div className="space-y-3 rounded-lg border border-border bg-canvas p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-navy">
              Hasil &amp; Pelacakan Gateway Terakhir
            </h3>
            {smokeTestBatch ? (
              <button
                type="button"
                disabled={polling}
                onClick={handlePollStatus}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-navy hover:border-navy disabled:opacity-50"
              >
                <RefreshSpinIcon
                  className={`h-3.5 w-3.5 ${polling ? "animate-spin" : ""}`}
                />
                <span>
                  {polling
                    ? "Memeriksa Gateway..."
                    : "Perbarui Status Gateway"}
                </span>
              </button>
            ) : null}
          </div>

          {!smokeTestBatch || !primaryRecipient ? (
            <p className="rounded-lg border border-border bg-surface p-3 text-muted">
              Belum ada pengiriman uji terbatas httpSMS pada sesi ini. Centang konfirmasi dan kirim 1 SMS uji untuk mencatat ID pesan dan status aktual gateway.
            </p>
          ) : (
            <div className="space-y-2.5 rounded-lg border border-border bg-surface p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono font-bold text-primary-strong">
                  {smokeTestBatch.id}
                </span>
                <SmsDeliveryBadge state={primaryRecipient.state} />
              </div>

              <dl className="space-y-1.5">
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-muted">Gateway Message ID:</dt>
                  <dd className="font-mono font-semibold text-navy">
                    {primaryRecipient.gatewayMessageId ?? "Belum tersedia"}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-muted">Request ID:</dt>
                  <dd className="font-mono text-ink">
                    {primaryRecipient.requestId ?? "-"}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-muted">Nomor Tujuan:</dt>
                  <dd className="font-mono text-ink">
                    {primaryRecipient.maskedPhone}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-muted">Pemeriksaan Terakhir:</dt>
                  <dd className="font-mono text-ink">
                    {primaryRecipient.statusCheckedAt
                      ? formatTimeWib(primaryRecipient.statusCheckedAt)
                      : formatTimeWib(smokeTestBatch.createdAt)}
                  </dd>
                </div>
              </dl>

              <p className="rounded-md bg-canvas p-2 text-ink">
                {primaryRecipient.reason ?? "-"}
              </p>

              {pollError ? (
                <div
                  role="alert"
                  className="rounded-md border border-status-warn/35 bg-status-warn-soft p-2 text-status-warn"
                >
                  Pembaruan status terkendala (status terakhir dipertahankan):{" "}
                  {pollError}
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
