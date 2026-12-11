"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ErrorPanel, LoadingPanel } from "@/components/ui/StateViews";
import {
  analyzeBroadcastTargets,
  applyAiTemplateToDraft,
  applyManualTemplateToDraft,
  buildAiScopePayload,
  computeSmsSegments,
  evaluateClientTemplateReadiness,
  type EditorDraftState,
} from "@/features/broadcast/broadcastEditorUtils";
import { AiEvacuationAnalysisPanel } from "@/features/broadcast/components/AiEvacuationAnalysisPanel";
import { BroadcastEditorSection } from "@/features/broadcast/components/AiTemplateGeneratorBar";
import { LatestBatchSummaryCard } from "@/features/broadcast/components/BroadcastBatchCard";
import {
  BroadcastConfirmModal,
  BroadcastTargetPreviewSection,
} from "@/features/broadcast/components/BroadcastConfirmModal";
import { LiveSmokeTestPanel } from "@/features/broadcast/components/LiveSmokeTestPanel";
import {
  analyzeEvacuation,
  generateTemplate,
  sendBroadcast,
  toBroadcastServiceError,
  type AiAnalyzeKnowledgeSummary,
} from "@/features/broadcast/services/broadcastAiService";
import { useConsole } from "@/features/console/ConsoleContext";
import { BROADCAST_TEMPLATES } from "@/lib/data/simulationDataset";
import type {
  AiBroadcastTemplateResult,
  AiEvacuationAnalysisResult,
  BroadcastBatchRecord,
  BroadcastCategory,
} from "@/types/cuak";

export function BroadcastView() {
  const {
    operator,
    uniqueFilteredMembers,
    filter,
    activeRegionLabel,
    faultMode,
    resetRegionFilter,
    broadcastBatches,
    addBroadcastBatch,
    updateBroadcastBatch,
  } = useConsole();

  const [includeStaleGps, setIncludeStaleGps] = useState(false);
  const [simulateGatewayOffline, setSimulateGatewayOffline] = useState(false);
  const [draft, setDraft] = useState<EditorDraftState>(() => ({
    category: "hazard_info",
    internalTitle: BROADCAST_TEMPLATES.hazard_info.defaultTitle,
    messageBody: BROADCAST_TEMPLATES.hazard_info.body,
    isAiDraft: false,
    aiDraftConfirmed: false,
  }));

  const scopeFingerprint = `${activeRegionLabel}|${filter.useRadiusFilter}|${filter.radiusKm}|${includeStaleGps}|${faultMode}`;
  const aiScopeKey = `${filter.kabupatenId}|${filter.kecamatanId}|${filter.useRadiusFilter}|${filter.radiusKm}|${faultMode}`;
  const [confirmedFingerprint, setConfirmedFingerprint] = useState(scopeFingerprint);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [latestBatchId, setLatestBatchId] = useState<string | null>(
    broadcastBatches[0]?.id ?? null
  );

  const [analyzingAi, setAnalyzingAi] = useState(false);
  const [analysisUi, setAnalysisUi] = useState<{
    scopeKey: string;
    result: AiEvacuationAnalysisResult | null;
    knowledgeSummary: AiAnalyzeKnowledgeSummary | null;
    error: string | null;
  } | null>(null);

  const [generatingTemplate, setGeneratingTemplate] = useState(false);
  const [lastAiTemplate, setLastAiTemplate] = useState<AiBroadcastTemplateResult | null>(null);
  const [templateFeedback, setTemplateFeedback] = useState<{
    scopeKey: string;
    category: BroadcastCategory;
    missingFields: string[] | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setReviewModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const targetAnalysis = useMemo(
    () => analyzeBroadcastTargets(uniqueFilteredMembers, includeStaleGps),
    [uniqueFilteredMembers, includeStaleGps]
  );

  const templateReadiness = useMemo(
    () =>
      evaluateClientTemplateReadiness({
        category: draft.category,
        faultMode,
        uniqueUsersInScope: uniqueFilteredMembers.length,
        allowedKabupatenIds: operator.allowedKabupatenIds,
        kabupatenId: filter.kabupatenId,
        kecamatanId: filter.kecamatanId,
      }),
    [draft.category, faultMode, uniqueFilteredMembers.length, operator.allowedKabupatenIds, filter.kabupatenId, filter.kecamatanId]
  );

  const latestBatch = useMemo(
    () => broadcastBatches.find((b) => b.id === latestBatchId) ?? broadcastBatches[0] ?? null,
    [broadcastBatches, latestBatchId]
  );

  const latestSmokeTestBatch = useMemo(
    () => broadcastBatches.find((b) => b.gatewayMode === "httpsms_live") ?? null,
    [broadcastBatches]
  );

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
  const trimmedMessage = draft.messageBody.trim();
  const segments = computeSmsSegments(trimmedMessage);
  const canOpenReview =
    !previewExpired &&
    targetAnalysis.validUniqueTargets.length > 0 &&
    draft.internalTitle.trim().length >= 3 &&
    trimmedMessage.length >= 10 &&
    !submitting;

  const scopedAnalysis = analysisUi?.scopeKey === aiScopeKey ? analysisUi : null;
  const scopedFeedback =
    templateFeedback?.scopeKey === aiScopeKey && templateFeedback.category === draft.category
      ? templateFeedback
      : null;

  function upsertBatchInContext(batch: BroadcastBatchRecord) {
    if (broadcastBatches.some((item) => item.id === batch.id)) {
      updateBroadcastBatch(batch);
    } else {
      addBroadcastBatch(batch);
    }
    setLatestBatchId(batch.id);
  }

  async function handleAnalyzeSituation() {
    if (analyzingAi) return;
    setAnalyzingAi(true);
    setAnalysisUi((prev) =>
      prev?.scopeKey === aiScopeKey ? { ...prev, error: null } : null
    );
    try {
      const response = await analyzeEvacuation(buildAiScopePayload(filter, faultMode));
      setAnalysisUi({
        scopeKey: aiScopeKey,
        result: response.analysis,
        knowledgeSummary: response.knowledgeSummary,
        error: null,
      });
    } catch (error: unknown) {
      const normalized = toBroadcastServiceError(error, "Gagal menjalankan analisis situasi AI.");
      setAnalysisUi({
        scopeKey: aiScopeKey,
        result: null,
        knowledgeSummary: null,
        error: normalized.message,
      });
    } finally {
      setAnalyzingAi(false);
    }
  }

  async function handleGenerateAiTemplate() {
    if (generatingTemplate || !templateReadiness.ready) return;
    setGeneratingTemplate(true);
    setTemplateFeedback(null);
    setDraft((prev) => ({ ...prev, aiDraftConfirmed: false }));

    try {
      const { template } = await generateTemplate({
        ...buildAiScopePayload(filter, faultMode),
        category: draft.category,
      });
      setLastAiTemplate(template);
      setDraft(applyAiTemplateToDraft(template));
    } catch (error: unknown) {
      const normalized = toBroadcastServiceError(error, "Gagal membuat draft template AI.");
      setTemplateFeedback({
        scopeKey: aiScopeKey,
        category: draft.category,
        missingFields:
          normalized.status === 422 && normalized.missingFields?.length
            ? normalized.missingFields
            : null,
        error: normalized.message,
      });
    } finally {
      setGeneratingTemplate(false);
    }
  }

  function handleSwitchManualTemplate(category: BroadcastCategory) {
    setTemplateFeedback(null);
    setLastAiTemplate(null);
    setDraft(applyManualTemplateToDraft(category));
  }

  function handleSelectCategory(category: BroadcastCategory) {
    setTemplateFeedback(null);
    setDraft((prev) => ({ ...prev, category, aiDraftConfirmed: false }));
  }

  async function handleConfirmSend() {
    if (submitting || previewExpired) return;
    if (draft.isAiDraft && !draft.aiDraftConfirmed) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const batch = await sendBroadcast({
        internalTitle: draft.internalTitle.trim(),
        category: draft.category,
        messageBody: trimmedMessage,
        regionLabel: filter.useRadiusFilter
          ? `${activeRegionLabel} (Radius ${filter.radiusKm} km)`
          : activeRegionLabel,
        recipientIds: targetAnalysis.validUniqueTargets.map((m) => m.userId),
        includeStaleGps,
        simulateGatewayOffline,
        isAiDraft: draft.isAiDraft,
        aiDraftConfirmed: draft.isAiDraft ? draft.aiDraftConfirmed : undefined,
      });
      upsertBatchInContext(batch);
      setReviewModalOpen(false);
    } catch (error: unknown) {
      const normalized = toBroadcastServiceError(error, "Gagal mengirim batch simulasi SMS.");
      setSubmitError(normalized.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy">Broadcast SMS Berbasis Lokasi</h1>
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

      <AiEvacuationAnalysisPanel
        regionLabel={activeRegionLabel}
        useRadiusFilter={filter.useRadiusFilter}
        radiusKm={filter.radiusKm}
        analyzing={analyzingAi}
        analysis={scopedAnalysis?.result ?? null}
        knowledgeSummary={scopedAnalysis?.knowledgeSummary ?? null}
        error={scopedAnalysis?.error ?? null}
        onAnalyze={handleAnalyzeSituation}
        onApplyRecommendedCategory={handleSelectCategory}
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <BroadcastTargetPreviewSection
          targetAnalysis={targetAnalysis}
          includeStaleGps={includeStaleGps}
          onToggleIncludeStaleGps={setIncludeStaleGps}
        />

        <BroadcastEditorSection
          draft={draft}
          readiness={templateReadiness}
          generating={generatingTemplate}
          lastTemplate={lastAiTemplate}
          serverMissingFields={scopedFeedback?.missingFields ?? null}
          templateError={scopedFeedback?.error ?? null}
          simulateGatewayOffline={simulateGatewayOffline}
          trimmedLength={trimmedMessage.length}
          segments={segments}
          submitError={submitError}
          canOpenReview={canOpenReview}
          onSelectCategory={handleSelectCategory}
          onGenerateAi={handleGenerateAiTemplate}
          onSwitchToManualTemplate={handleSwitchManualTemplate}
          onChangeTitle={(value) =>
            setDraft((prev) => ({ ...prev, internalTitle: value, aiDraftConfirmed: false }))
          }
          onChangeBody={(value) =>
            setDraft((prev) => ({ ...prev, messageBody: value, aiDraftConfirmed: false }))
          }
          onToggleOffline={setSimulateGatewayOffline}
          onOpenReview={() => {
            setSubmitError(null);
            setReviewModalOpen(true);
          }}
        />
      </div>

      {latestBatch ? <LatestBatchSummaryCard batch={latestBatch} /> : null}

      <LiveSmokeTestPanel
        activeRegionLabel={activeRegionLabel}
        smokeTestBatch={latestSmokeTestBatch}
        onBatchSynced={upsertBatchInContext}
      />

      <BroadcastConfirmModal
        open={reviewModalOpen}
        activeRegionLabel={activeRegionLabel}
        targetCount={targetAnalysis.validUniqueTargets.length}
        segments={segments}
        messageBody={draft.messageBody}
        isAiDraft={draft.isAiDraft}
        aiDraftConfirmed={draft.aiDraftConfirmed}
        submitting={submitting}
        submitError={submitError}
        onChangeAiDraftConfirmed={(checked) =>
          setDraft((prev) => ({ ...prev, aiDraftConfirmed: checked }))
        }
        onClose={() => setReviewModalOpen(false)}
        onConfirmSend={handleConfirmSend}
      />
    </div>
  );
}
