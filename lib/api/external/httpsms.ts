import axios from "axios";
import type { SmsDeliveryState } from "@/types/cuak";

export const ALLOWLISTED_SMOKE_TEST_NUMBER = "+6285717678317";
export const SMOKE_TEST_EXACT_MESSAGE =
  "[TEST CUAK] Integrasi httpSMS Gateway Find My CUAK berhasil diuji. Pesan ini merupakan pengujian sistem, bukan peringatan bencana.";

const HTTPSMS_BASE_URL = "https://api.httpsms.com";
const HTTPSMS_TIMEOUT_MS = 10000;

export class HttpSmsGuardError extends Error {
  readonly status = 403;
  readonly code = "RECIPIENT_NOT_ALLOWLISTED";

  constructor(
    message = "Pengiriman SMS live diblokir: hanya nomor uji resmi yang diizinkan saat backend bersama belum aktif."
  ) {
    super(message);
    this.name = "HttpSmsGuardError";
  }
}

export class HttpSmsClientError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpSmsClientError";
    this.status = status;
  }
}

export interface HttpSmsMessageDto {
  id?: string | null;
  request_id?: string | null;
  status?: string | null;
  sent_at?: string | null;
  delivered_at?: string | null;
  failed_at?: string | null;
  expired_at?: string | null;
  failure_reason?: string | null;
}

export interface HttpSmsApiEnvelope<T> {
  status?: string;
  message?: string;
  data?: T;
}

export interface HttpSmsHttpClient {
  post<T>(
    url: string,
    data?: unknown,
    config?: Record<string, unknown>
  ): Promise<{ data: T }>;
  get<T>(
    url: string,
    config?: Record<string, unknown>
  ): Promise<{ data: T }>;
}

export interface HttpSmsSendResult {
  gatewayMessageId: string | undefined;
  requestId: string;
  state: SmsDeliveryState;
  rawStatus: string | null;
  sentAt: string | null;
  deliveredAt: string | null;
  failedAt: string | null;
  reason: string;
}

export interface HttpSmsStatusResult extends HttpSmsSendResult {
  checkedAt: string;
}

export function assertLiveRecipientAllowed(phoneE164: string): string {
  const normalized = phoneE164.trim();
  if (normalized !== ALLOWLISTED_SMOKE_TEST_NUMBER) {
    throw new HttpSmsGuardError();
  }
  return normalized;
}

export function createHttpSmsClient(apiKey: string): HttpSmsHttpClient {
  return axios.create({
    baseURL: HTTPSMS_BASE_URL,
    timeout: HTTPSMS_TIMEOUT_MS,
    headers: {
      "x-api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
  });
}

export function mapHttpSmsStatus(
  payload: HttpSmsMessageDto | null | undefined,
  topLevelStatus?: string | null
): SmsDeliveryState {
  if (!payload) {
    return "unknown";
  }

  const normalizedStatus = payload.status?.trim().toLowerCase() ?? "";
  const normalizedTopStatus = topLevelStatus?.trim().toLowerCase() ?? "";

  if (
    Boolean(payload.failed_at) ||
    Boolean(payload.expired_at) ||
    normalizedStatus === "failed" ||
    normalizedStatus === "expired"
  ) {
    return "failed";
  }

  if (Boolean(payload.delivered_at) || normalizedStatus === "delivered") {
    return "delivered";
  }

  if (Boolean(payload.sent_at) || normalizedStatus === "sent") {
    return "sent";
  }

  if (
    normalizedStatus === "pending" ||
    normalizedStatus === "queued" ||
    normalizedStatus === "accepted" ||
    normalizedStatus === "sending"
  ) {
    return "accepted";
  }

  if (
    Boolean(payload.id) &&
    (normalizedStatus === "success" || normalizedTopStatus === "success")
  ) {
    return "accepted";
  }

  return "unknown";
}

function buildStatusReason(
  state: SmsDeliveryState,
  dto?: HttpSmsMessageDto | null
): string {
  if (state === "failed") {
    return (
      dto?.failure_reason?.trim() ||
      "Gateway httpSMS melaporkan pengiriman gagal atau kedaluwarsa."
    );
  }
  if (state === "delivered") {
    return "Bukti terima (delivered) dikonfirmasi oleh gateway httpSMS.";
  }
  if (state === "sent") {
    return "Pesan telah dikirim dari perangkat gateway httpSMS; menunggu bukti terima.";
  }
  if (state === "accepted") {
    return "Diterima oleh API httpSMS ke antrean pengiriman (belum merupakan bukti terima).";
  }
  return "Status pengiriman belum dapat dipastikan dari respons gateway httpSMS.";
}

function resolveGatewayCredentials(options?: {
  client?: HttpSmsHttpClient;
  senderNumber?: string;
}): { client: HttpSmsHttpClient; senderNumber: string } {
  const senderNumber =
    options?.senderNumber?.trim() || process.env.SENDER_NUMBER?.trim();
  if (!senderNumber) {
    throw new HttpSmsClientError(
      503,
      "Nomor pengirim gateway httpSMS (SENDER_NUMBER) belum dikonfigurasi."
    );
  }

  if (options?.client) {
    return { client: options.client, senderNumber };
  }

  const apiKey = process.env.HTTPSMS_API_KEY?.trim();
  if (!apiKey) {
    throw new HttpSmsClientError(
      503,
      "Kredensial gateway httpSMS (HTTPSMS_API_KEY) belum dikonfigurasi."
    );
  }

  return {
    client: createHttpSmsClient(apiKey),
    senderNumber,
  };
}

function normalizeHttpSmsError(
  error: unknown,
  fallbackMessage: string
): HttpSmsClientError {
  if (error instanceof HttpSmsClientError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? 502;
    if (status === 401 || status === 403) {
      return new HttpSmsClientError(
        503,
        "Autentikasi gateway httpSMS ditolak; periksa konfigurasi API key."
      );
    }
    if (status === 429) {
      return new HttpSmsClientError(
        429,
        "Gateway httpSMS membatasi laju permintaan; tunggu beberapa saat sebelum mencoba lagi."
      );
    }
    if (error.code === "ECONNABORTED" || /timeout/i.test(error.message)) {
      return new HttpSmsClientError(
        504,
        "Koneksi ke gateway httpSMS melebihi batas waktu."
      );
    }
    return new HttpSmsClientError(status >= 400 ? status : 502, fallbackMessage);
  }

  return new HttpSmsClientError(502, fallbackMessage);
}

export async function sendHttpSmsMessage(params: {
  to: string;
  content: string;
  requestId: string;
  client?: HttpSmsHttpClient;
  senderNumber?: string;
}): Promise<HttpSmsSendResult> {
  const recipientPhone = assertLiveRecipientAllowed(params.to);

  const { client, senderNumber } = resolveGatewayCredentials({
    client: params.client,
    senderNumber: params.senderNumber,
  });

  try {
    const response = await client.post<HttpSmsApiEnvelope<HttpSmsMessageDto>>(
      "/v1/messages/send",
      {
        from: senderNumber,
        to: recipientPhone,
        content: params.content,
        request_id: params.requestId,
      }
    );

    const dto = response.data?.data ?? null;
    const state = mapHttpSmsStatus(dto, response.data?.status);

    return {
      gatewayMessageId: dto?.id?.trim() || undefined,
      requestId: dto?.request_id?.trim() || params.requestId,
      state,
      rawStatus: dto?.status ?? response.data?.status ?? null,
      sentAt: dto?.sent_at ?? null,
      deliveredAt: dto?.delivered_at ?? null,
      failedAt: dto?.failed_at ?? dto?.expired_at ?? null,
      reason: buildStatusReason(state, dto),
    };
  } catch (error: unknown) {
    throw normalizeHttpSmsError(
      error,
      "Gagal mengirim permintaan SMS ke gateway httpSMS."
    );
  }
}

export async function fetchHttpSmsMessageStatus(params: {
  gatewayMessageId?: string;
  requestId?: string;
  to: string;
  client?: HttpSmsHttpClient;
  senderNumber?: string;
}): Promise<HttpSmsStatusResult> {
  const recipientPhone = assertLiveRecipientAllowed(params.to);

  const { client, senderNumber } = resolveGatewayCredentials({
    client: params.client,
    senderNumber: params.senderNumber,
  });

  let matchedDto: HttpSmsMessageDto | null = null;
  let topLevelStatus: string | null = null;

  try {
    if (params.gatewayMessageId) {
      try {
        const singleResp = await client.get<
          HttpSmsApiEnvelope<HttpSmsMessageDto>
        >(`/v1/messages/${encodeURIComponent(params.gatewayMessageId)}`);
        matchedDto = singleResp.data?.data ?? null;
        topLevelStatus = singleResp.data?.status ?? null;
      } catch (singleErr: unknown) {
        const status = axios.isAxiosError(singleErr)
          ? singleErr.response?.status
          : undefined;
        if (status !== 404 && status !== 405) {
          throw singleErr;
        }
      }
    }

    if (!matchedDto) {
      const listResp = await client.get<HttpSmsApiEnvelope<HttpSmsMessageDto[]>>(
        "/v1/messages",
        {
          params: {
            owner: senderNumber,
            contact: recipientPhone,
            limit: 20,
          },
        }
      );

      topLevelStatus = listResp.data?.status ?? null;
      const items = Array.isArray(listResp.data?.data)
        ? listResp.data.data
        : [];
      matchedDto =
        items.find(
          (item) =>
            (params.gatewayMessageId && item.id === params.gatewayMessageId) ||
            (params.requestId && item.request_id === params.requestId)
        ) ?? null;
    }

    const state = mapHttpSmsStatus(matchedDto, topLevelStatus);
    return {
      gatewayMessageId:
        matchedDto?.id?.trim() || params.gatewayMessageId || undefined,
      requestId: matchedDto?.request_id?.trim() || params.requestId || "",
      state,
      rawStatus: matchedDto?.status ?? topLevelStatus,
      sentAt: matchedDto?.sent_at ?? null,
      deliveredAt: matchedDto?.delivered_at ?? null,
      failedAt: matchedDto?.failed_at ?? matchedDto?.expired_at ?? null,
      reason: buildStatusReason(state, matchedDto),
      checkedAt: new Date().toISOString(),
    };
  } catch (error: unknown) {
    throw normalizeHttpSmsError(
      error,
      "Gagal memeriksa status pengiriman dari gateway httpSMS."
    );
  }
}
