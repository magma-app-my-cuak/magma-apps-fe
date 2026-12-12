import axios from "axios";
import { apiClient } from "@/lib/api/client";
import type {
  AiAnalyzeRequestInput,
  AiTemplateRequestInput,
  BroadcastPayloadInput,
} from "@/lib/validation/schemas";
import type {
  AiBroadcastTemplateResult,
  AiEvacuationAnalysisResult,
  BroadcastBatchRecord,
} from "@/types/cuak";

export interface AiAnalyzeKnowledgeSummary {
  regionLabel: string;
  dataSourceMode: "simulation" | "live_backend";
  magmaAvailable: boolean;
  poskoCount: number;
  verifiedPoskoCount: number;
  telemetryUnavailable: boolean;
}

export interface AiAnalyzeResponse {
  analysis: AiEvacuationAnalysisResult;
  knowledgeSummary: AiAnalyzeKnowledgeSummary;
}

export interface AiTemplateResponse {
  template: AiBroadcastTemplateResult;
}

export interface BroadcastPollResponse {
  batch: BroadcastBatchRecord;
  pollError?: string;
}

export class BroadcastServiceError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly missingFields?: string[];

  constructor(params: {
    status: number;
    message: string;
    code?: string;
    missingFields?: string[];
  }) {
    super(params.message);
    this.name = "BroadcastServiceError";
    this.status = params.status;
    this.code = params.code;
    this.missingFields = params.missingFields;
  }
}

export function toBroadcastServiceError(
  error: unknown,
  fallbackMessage: string
): BroadcastServiceError {
  if (error instanceof BroadcastServiceError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const status =
      error.code === "ECONNABORTED" ? 504 : (error.response?.status ?? 502);
    const data = error.response?.data as
      | {
          message?: unknown;
          error?: unknown;
          code?: unknown;
          missingFields?: unknown;
        }
      | undefined;

    const rawMessage =
      typeof data?.message === "string" && data.message.trim().length > 0
        ? data.message.trim()
        : typeof data?.error === "string" && data.error.trim().length > 0
          ? data.error.trim()
          : error.code === "ECONNABORTED"
            ? "Permintaan melebihi batas waktu. Alur broadcast manual tetap tersedia."
            : fallbackMessage;

    const code = typeof data?.code === "string" ? data.code : undefined;
    const missingFields = Array.isArray(data?.missingFields)
      ? data.missingFields.filter(
          (item): item is string =>
            typeof item === "string" && item.trim().length > 0
        )
      : undefined;

    return new BroadcastServiceError({
      status,
      message: rawMessage,
      code,
      missingFields,
    });
  }

  return new BroadcastServiceError({
    status: 500,
    message: fallbackMessage,
  });
}

export async function analyzeEvacuation(
  input: AiAnalyzeRequestInput
): Promise<AiAnalyzeResponse> {
  try {
    const { data } = await apiClient.post<AiAnalyzeResponse>(
      "/ai/analyze",
      input,
      { timeout: 20000 }
    );
    return data;
  } catch (error: unknown) {
    throw toBroadcastServiceError(
      error,
      "Gagal menjalankan analisis situasi AI. Broadcast manual tetap dapat digunakan."
    );
  }
}

export async function generateTemplate(
  input: AiTemplateRequestInput
): Promise<AiTemplateResponse> {
  try {
    const { data } = await apiClient.post<AiTemplateResponse>(
      "/ai/template",
      input,
      { timeout: 20000 }
    );
    return data;
  } catch (error: unknown) {
    throw toBroadcastServiceError(
      error,
      "Gagal membuat draft template AI. Anda tetap dapat menyusun pesan secara manual."
    );
  }
}

export async function listBroadcastBatches(): Promise<BroadcastBatchRecord[]> {
  try {
    const { data } = await apiClient.get<{ batches: BroadcastBatchRecord[] }>(
      "/broadcast"
    );
    return Array.isArray(data?.batches) ? data.batches : [];
  } catch (error: unknown) {
    throw toBroadcastServiceError(
      error,
      "Gagal memuat riwayat batch broadcast dari server."
    );
  }
}

export async function sendBroadcast(
  payload: BroadcastPayloadInput
): Promise<BroadcastBatchRecord> {
  try {
    const { data } = await apiClient.post<{ batch: BroadcastBatchRecord }>(
      "/broadcast",
      payload
    );
    return data.batch;
  } catch (error: unknown) {
    throw toBroadcastServiceError(
      error,
      "Gagal mengirim permintaan batch broadcast."
    );
  }
}

export async function pollBatchStatus(
  batchId: string
): Promise<BroadcastPollResponse> {
  try {
    const { data } = await apiClient.get<BroadcastPollResponse>(
      "/broadcast/status",
      {
        params: { batchId },
      }
    );
    return data;
  } catch (error: unknown) {
    throw toBroadcastServiceError(
      error,
      "Gagal memperbarui status pengiriman dari gateway httpSMS."
    );
  }
}

export async function resendFailedRecipients(
  batchId: string,
  recipientIds: string[]
): Promise<BroadcastBatchRecord> {
  try {
    const { data } = await apiClient.post<{ batch: BroadcastBatchRecord }>(
      "/broadcast/resend",
      {
        batchId,
        recipientIds,
      }
    );
    return data.batch;
  } catch (error: unknown) {
    throw toBroadcastServiceError(
      error,
      "Gagal mengirim ulang penerima berstatus gagal."
    );
  }
}
