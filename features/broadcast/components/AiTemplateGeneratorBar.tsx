"use client";

import {
  BroadcastWaveIcon,
  RefreshSpinIcon,
  ShieldCheckIcon,
  SosBeaconIcon,
  UnconfirmedQuestionIcon,
} from "@/components/ui/Icons";
import { Select } from "@/components/ui/Select";
import {
  BROADCAST_CATEGORIES,
  BROADCAST_CATEGORY_LABELS,
  MAX_SMS_LENGTH,
  type ClientTemplateReadiness,
  type EditorDraftState,
} from "@/features/broadcast/broadcastEditorUtils";
import { formatTimeWib } from "@/lib/geo/hazardMath";
import type {
  AiBroadcastTemplateResult,
  BroadcastCategory,
} from "@/types/cuak";

interface AiTemplateGeneratorBarProps {
  selectedCategory: BroadcastCategory;
  readiness: ClientTemplateReadiness;
  generating: boolean;
  isAiDraft: boolean;
  aiDraftConfirmed: boolean;
  lastTemplate: AiBroadcastTemplateResult | null;
  serverMissingFields: string[] | null;
  error: string | null;
  onSelectCategory: (category: BroadcastCategory) => void;
  onGenerate: () => void;
  onSwitchToManualTemplate: (category: BroadcastCategory) => void;
}

export function AiTemplateGeneratorBar({
  selectedCategory,
  readiness,
  generating,
  isAiDraft,
  aiDraftConfirmed,
  lastTemplate,
  serverMissingFields,
  error,
  onSelectCategory,
  onGenerate,
  onSwitchToManualTemplate,
}: AiTemplateGeneratorBarProps) {
  const blockedFields =
    serverMissingFields && serverMissingFields.length > 0
      ? serverMissingFields
      : !readiness.ready
        ? readiness.missingFields
        : [];

  const isGenerateDisabled = generating || !readiness.ready;

  return (
    <div className="space-y-3 rounded-lg border border-border bg-canvas p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="block text-xs font-bold text-navy">
            Generator Draft Pesan AI Berdasarkan Konteks Wilayah
          </span>
          <p className="text-[11px] text-muted">
            Pilih kategori lalu buat draft terverifikasi, atau gunakan template manual dasar di bawah.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSwitchToManualTemplate(selectedCategory)}
          className="min-h-11 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-navy hover:border-navy"
        >
          Pakai Template Manual
        </button>
      </div>

      <div
        role="group"
        aria-label="Kategori Template Broadcast"
        className="flex flex-wrap gap-2"
      >
        {BROADCAST_CATEGORIES.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectCategory(cat)}
              className={`min-h-11 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? "border-primary-strong bg-primary-soft text-primary-strong"
                  : "border-border bg-surface text-ink hover:border-navy"
              }`}
            >
              {BROADCAST_CATEGORY_LABELS[cat]}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          disabled={isGenerateDisabled}
          onClick={onGenerate}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-white transition hover:bg-primary-strong disabled:opacity-50"
        >
          <RefreshSpinIcon
            className={`h-4 w-4 ${generating ? "animate-spin" : ""}`}
          />
          <span>
            {generating
              ? "Menyusun Draft AI..."
              : isAiDraft
                ? "Regenerate Draft AI"
                : "Generate Draft AI"}
          </span>
        </button>

        {isAiDraft ? (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-primary-strong/25 bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary-strong">
            <ShieldCheckIcon className="h-3.5 w-3.5 shrink-0" />
            <span>
              Draft AI Aktif
              {aiDraftConfirmed
                ? " (Disahkan)"
                : " (Perlu tinjauan & konfirmasi operator)"}
            </span>
          </span>
        ) : (
          <span className="text-xs font-medium text-muted">
            Mode editor saat ini: Manual Operator
          </span>
        )}
      </div>

      {blockedFields.length > 0 ? (
        <div
          role="alert"
          className="rounded-lg border border-status-warn/35 bg-status-warn-soft p-3 text-xs"
        >
          <div className="flex items-start gap-2">
            <UnconfirmedQuestionIcon className="mt-0.5 h-4 w-4 shrink-0 text-status-warn" />
            <div className="space-y-1">
              <p className="font-bold text-status-warn">
                Pembuatan draft AI untuk kategori {BROADCAST_CATEGORY_LABELS[selectedCategory]} diblokir
              </p>
              <ul className="list-disc space-y-0.5 pl-4 text-ink">
                {blockedFields.map((field) => (
                  <li key={field}>{field}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : null}

      {error && (!serverMissingFields || serverMissingFields.length === 0) ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-status-sos/30 bg-status-sos-soft p-3 text-xs text-status-sos"
        >
          <SosBeaconIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {isAiDraft && lastTemplate ? (
        <div className="space-y-2 rounded-lg border border-border bg-surface p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-navy">
              Catatan Landasan Data (Grounding)
            </span>
            <span className="font-mono text-[11px] text-muted">
              {lastTemplate.modelId} | {formatTimeWib(lastTemplate.generatedAt)}
            </span>
          </div>
          {lastTemplate.groundingNotes.length > 0 ? (
            <ul className="list-disc space-y-0.5 pl-4 text-ink">
              {lastTemplate.groundingNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          ) : null}
          {lastTemplate.warnings.length > 0 ? (
            <div className="rounded-md border border-status-warn/30 bg-status-warn-soft p-2 text-ink">
              <p className="font-semibold text-status-warn">Peringatan AI:</p>
              <ul className="mt-0.5 list-disc space-y-0.5 pl-4">
                {lastTemplate.warnings.map((warn) => (
                  <li key={warn}>{warn}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

interface BroadcastEditorSectionProps {
  draft: EditorDraftState;
  readiness: ClientTemplateReadiness;
  generating: boolean;
  lastTemplate: AiBroadcastTemplateResult | null;
  serverMissingFields: string[] | null;
  templateError: string | null;
  simulateGatewayOffline: boolean;
  trimmedLength: number;
  segments: number;
  submitError: string | null;
  canOpenReview: boolean;
  onSelectCategory: (category: BroadcastCategory) => void;
  onGenerateAi: () => void;
  onSwitchToManualTemplate: (category: BroadcastCategory) => void;
  onChangeTitle: (value: string) => void;
  onChangeBody: (value: string) => void;
  onToggleOffline: (checked: boolean) => void;
  onOpenReview: () => void;
}

export function BroadcastEditorSection({
  draft,
  readiness,
  generating,
  lastTemplate,
  serverMissingFields,
  templateError,
  simulateGatewayOffline,
  trimmedLength,
  segments,
  submitError,
  canOpenReview,
  onSelectCategory,
  onGenerateAi,
  onSwitchToManualTemplate,
  onChangeTitle,
  onChangeBody,
  onToggleOffline,
  onOpenReview,
}: BroadcastEditorSectionProps) {
  return (
    <section className="space-y-4 rounded-lg border border-border bg-surface p-5 lg:col-span-3">
      <h2 className="text-base font-bold text-navy">
        2. Editor Pesan &amp; Generator Template AI
      </h2>

      <AiTemplateGeneratorBar
        selectedCategory={draft.category}
        readiness={readiness}
        generating={generating}
        isAiDraft={draft.isAiDraft}
        aiDraftConfirmed={draft.aiDraftConfirmed}
        lastTemplate={lastTemplate}
        serverMissingFields={serverMissingFields}
        error={templateError}
        onSelectCategory={onSelectCategory}
        onGenerate={onGenerateAi}
        onSwitchToManualTemplate={onSwitchToManualTemplate}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="broadcast-title" className="block text-xs font-semibold text-navy">
            Judul Internal Batch
          </label>
          <input
            id="broadcast-title"
            type="text"
            maxLength={80}
            value={draft.internalTitle}
            onChange={(e) => onChangeTitle(e.target.value)}
            placeholder="Judul catatan internal operator"
            className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-navy"
          />
        </div>

        <div>
          <label htmlFor="broadcast-category" className="block text-xs font-semibold text-navy">
            Kategori Pesan
          </label>
          <Select<BroadcastCategory>
            id="broadcast-category"
            value={draft.category}
            options={BROADCAST_CATEGORIES.map((key) => ({
              value: key,
              label: BROADCAST_CATEGORY_LABELS[key],
            }))}
            onChange={onSelectCategory}
            className="mt-1 w-full"
          />
        </div>
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="broadcast-body" className="block text-xs font-semibold text-navy">
            Isi Pesan SMS (Mode Demo otomatis diawali [SIMULASI CUAK])
          </label>
          <span className="font-mono text-xs text-muted">
            {trimmedLength}/{MAX_SMS_LENGTH} karakter | Estimasi {segments} segmen SMS
          </span>
        </div>
        <textarea
          id="broadcast-body"
          rows={5}
          maxLength={MAX_SMS_LENGTH}
          value={draft.messageBody}
          onChange={(e) => onChangeBody(e.target.value)}
          placeholder="[SIMULASI CUAK] Tulis instruksi singkat dan jelas..."
          className="mt-1.5 w-full rounded-lg border border-border bg-surface p-3 text-sm text-navy"
        />
      </div>

      <label className="flex min-h-11 items-center gap-2.5 rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-ink">
        <input
          type="checkbox"
          checked={simulateGatewayOffline}
          onChange={(e) => onToggleOffline(e.target.checked)}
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
          onClick={onOpenReview}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary-strong px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-navy disabled:opacity-50"
        >
          <BroadcastWaveIcon className="h-4 w-4" />
          <span>Review &amp; Konfirmasi Kirim</span>
        </button>
      </div>
    </section>
  );
}
