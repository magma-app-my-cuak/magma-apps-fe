import axios from "axios";
import { apiClient } from "@/lib/api/client";
import type {
  MagmaBffResponse,
  MagmaEarthquakeItem,
  MagmaGunungApiDashboard,
  MagmaSourceStatus,
  MagmaStatusDateSummary,
  MagmaVolcanoDetail,
  MagmaVolcanoItem,
  MyLocationExposureResult,
} from "@/types/magma";

export interface MagmaServiceResult<T> extends MagmaBffResponse<T> {
  httpStatus: number;
  errorCode?: string;
}

const VALID_SOURCE_STATUSES: ReadonlySet<MagmaSourceStatus> = new Set([
  "live",
  "cached",
  "stale_rate_limited",
  "stale_error",
  "unavailable",
]);

function parseRetryAfterHeader(headers: unknown): number | null {
  if (!headers || typeof headers !== "object") return null;
  const record = headers as Record<string, unknown>;
  const raw = record["retry-after"] ?? record["Retry-After"];
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    return Math.ceil(raw);
  }
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const numeric = Number(trimmed);
  if (Number.isFinite(numeric) && numeric > 0) {
    return Math.ceil(numeric);
  }

  const targetMs = Date.parse(trimmed);
  if (Number.isFinite(targetMs)) {
    const diffSeconds = Math.ceil((targetMs - Date.now()) / 1000);
    return diffSeconds > 0 ? diffSeconds : 1;
  }
  return null;
}

function normalizeBffPayload<T>(
  raw: unknown,
  fallbackStatus: MagmaSourceStatus,
  fallbackNotice: string | null,
  fallbackRetryAfter: number | null
): Omit<MagmaServiceResult<T>, "httpStatus"> {
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    const rawStatus = obj.sourceStatus;
    const sourceStatus =
      typeof rawStatus === "string" &&
      VALID_SOURCE_STATUSES.has(rawStatus as MagmaSourceStatus)
        ? (rawStatus as MagmaSourceStatus)
        : fallbackStatus;
    const data = ("data" in obj ? (obj.data as T | null) : null) ?? null;
    const fetchedAt =
      typeof obj.fetchedAt === "string" && obj.fetchedAt.length > 0
        ? obj.fetchedAt
        : new Date().toISOString();
    const retryAfterSeconds =
      typeof obj.retryAfterSeconds === "number" &&
      Number.isFinite(obj.retryAfterSeconds) &&
      obj.retryAfterSeconds > 0
        ? Math.ceil(obj.retryAfterSeconds)
        : fallbackRetryAfter;
    const notice =
      typeof obj.notice === "string" && obj.notice.trim().length > 0
        ? obj.notice
        : typeof obj.message === "string" && obj.message.trim().length > 0
          ? obj.message
          : fallbackNotice;
    const errorCode = typeof obj.code === "string" ? obj.code : undefined;

    return {
      data,
      sourceStatus,
      fetchedAt,
      retryAfterSeconds,
      notice,
      errorCode,
    };
  }

  return {
    data: null,
    sourceStatus: fallbackStatus,
    fetchedAt: new Date().toISOString(),
    retryAfterSeconds: fallbackRetryAfter,
    notice: fallbackNotice,
  };
}

export function isMagmaRequestAborted(error: unknown): boolean {
  if (axios.isCancel(error)) return true;
  if (axios.isAxiosError(error) && error.code === "ERR_CANCELED") return true;
  if (error instanceof DOMException && error.name === "AbortError") return true;
  return false;
}

async function getMagmaEndpoint<T>(
  path: string,
  options?: {
    params?: Record<string, string | number>;
    signal?: AbortSignal;
    fallbackErrorNotice?: string;
  }
): Promise<MagmaServiceResult<T>> {
  try {
    const response = await apiClient.get<MagmaBffResponse<T>>(path, {
      params: options?.params,
      signal: options?.signal,
    });
    const normalized = normalizeBffPayload<T>(
      response.data,
      "live",
      null,
      parseRetryAfterHeader(response.headers)
    );
    return {
      ...normalized,
      httpStatus: response.status,
    };
  } catch (error: unknown) {
    if (isMagmaRequestAborted(error)) {
      throw error;
    }

    if (axios.isAxiosError(error)) {
      const httpStatus = error.response?.status ?? 502;
      const retryFromHeader = parseRetryAfterHeader(error.response?.headers);
      const fallbackNotice =
        httpStatus === 429
          ? `Batas permintaan API MAGMA tercapai (429).${retryFromHeader ? ` Coba lagi dalam ${retryFromHeader} detik.` : ""}`
          : httpStatus === 400
            ? "Permintaan koordinat atau parameter tidak valid."
            : httpStatus === 401
              ? "Sesi operator tidak aktif. Silakan masuk kembali."
              : options?.fallbackErrorNotice ??
                "Layanan MAGMA sedang mengalami gangguan sementara.";

      const normalized = normalizeBffPayload<T>(
        error.response?.data,
        "unavailable",
        fallbackNotice,
        retryFromHeader
      );

      return {
        ...normalized,
        httpStatus,
      };
    }

    return {
      data: null,
      sourceStatus: "unavailable",
      fetchedAt: new Date().toISOString(),
      retryAfterSeconds: null,
      notice:
        options?.fallbackErrorNotice ??
        "Gagal terhubung ke layanan proxy MAGMA.",
      httpStatus: 500,
    };
  }
}

export function fetchVolcanoList(signal?: AbortSignal) {
  return getMagmaEndpoint<MagmaVolcanoItem[]>("/magma/volcano/list", {
    signal,
    fallbackErrorNotice: "Daftar gunung api MAGMA sementara tidak tersedia.",
  });
}

export function fetchVolcanoStatusDate(signal?: AbortSignal) {
  return getMagmaEndpoint<MagmaStatusDateSummary>("/magma/volcano/status-date", {
    signal,
    fallbackErrorNotice: "Ringkasan tanggal status gunung api sementara tidak tersedia.",
  });
}

export function fetchGunungApiDashboard(signal?: AbortSignal) {
  return getMagmaEndpoint<MagmaGunungApiDashboard>("/magma/dashboard/gunung-api", {
    signal,
    fallbackErrorNotice: "Ringkasan dasbor gunung api MAGMA sementara tidak tersedia.",
  });
}

export function fetchEarthquakes(page = 1, signal?: AbortSignal) {
  return getMagmaEndpoint<MagmaEarthquakeItem[]>("/magma/earthquake-tsunami", {
    params: { page },
    signal,
    fallbackErrorNotice: "Daftar gempabumi MAGMA sementara tidak tersedia.",
  });
}

export function fetchLatestEarthquake(signal?: AbortSignal) {
  return getMagmaEndpoint<MagmaEarthquakeItem>("/magma/earthquake-tsunami/latest", {
    signal,
    fallbackErrorNotice: "Data gempabumi terkini MAGMA sementara tidak tersedia.",
  });
}

export function fetchVolcanoDetail(code: string, signal?: AbortSignal) {
  const safeCode = encodeURIComponent(code.trim().toUpperCase());
  return getMagmaEndpoint<MagmaVolcanoDetail>(`/magma/volcano/detail/${safeCode}`, {
    signal,
    fallbackErrorNotice: `Detail laporan VAR/VEN gunung api ${safeCode} sementara tidak tersedia.`,
  });
}

export function checkMyLocation(
  lat: number,
  lng: number,
  signal?: AbortSignal
) {
  return getMagmaEndpoint<MyLocationExposureResult>(
    "/public/geohazard/my-location",
    {
      params: { lat, lng },
      signal,
      fallbackErrorNotice: "Pemeriksaan paparan lokasi geohazard sementara tidak tersedia.",
    }
  );
}
