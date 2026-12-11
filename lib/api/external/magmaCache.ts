import type { MagmaBffResponse, MagmaSourceStatus } from "@/types/magma";

export type MagmaRateBucket = "v2" | "my-location";

export interface MagmaExecutionResult<T> extends MagmaBffResponse<T> {
  httpStatus: 200 | 429 | 502 | 504;
}

export interface ExecuteWithCacheParams<T> {
  key: string;
  bucket: MagmaRateBucket;
  ttlMs: number;
  fetcher: () => Promise<T>;
}

export interface MagmaCacheEngineOptions {
  now?: () => number;
  maxEntries?: number;
  v2PerMinuteCap?: number;
  v2PerDayCap?: number;
  myLocationPerSecondCap?: number;
}

export interface MagmaCacheEngine {
  executeWithCache: <T>(params: ExecuteWithCacheParams<T>) => Promise<MagmaExecutionResult<T>>;
  clear: () => void;
  getRateSnapshot: () => {
    v2CooldownUntilMs: number;
    v2MinuteCount: number;
    v2DayCount: number;
    v2UtcDayKey: string;
    myLocationCooldownUntilMs: number;
    myLocationSecondCount: number;
    cacheSize: number;
  };
}

interface CacheEntry<T> {
  value: T;
  fetchedAtMs: number;
  expiresAtMs: number;
}

const DEFAULT_RETRY_AFTER_MS = 60_000;
const MIN_RETRY_AFTER_MS = 1_000;
const MAX_RETRY_AFTER_MS = 3_600_000;
const MINUTE_WINDOW_MS = 60_000;
const SECOND_WINDOW_MS = 1_000;

export class MagmaUpstreamError extends Error {
  readonly status: number | null;
  readonly retryAfterHeader: unknown;
  readonly isTimeout: boolean;

  constructor(
    message: string,
    options: { status?: number | null; retryAfterHeader?: unknown; isTimeout?: boolean } = {}
  ) {
    super(message);
    this.name = "MagmaUpstreamError";
    this.status = options.status ?? null;
    this.retryAfterHeader = options.retryAfterHeader ?? null;
    this.isTimeout = options.isTimeout ?? false;
  }
}

function clampRetryAfterMs(ms: number): number {
  if (!Number.isFinite(ms)) return DEFAULT_RETRY_AFTER_MS;
  return Math.min(MAX_RETRY_AFTER_MS, Math.max(MIN_RETRY_AFTER_MS, Math.ceil(ms)));
}

export function parseRetryAfterMs(headerValue: unknown, nowMs: number = Date.now()): number {
  const raw = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  if (typeof raw === "number") {
    return Number.isFinite(raw) && raw >= 0 ? clampRetryAfterMs(raw * 1000) : DEFAULT_RETRY_AFTER_MS;
  }
  if (typeof raw !== "string") return DEFAULT_RETRY_AFTER_MS;

  const trimmed = raw.trim();
  if (trimmed.length === 0) return DEFAULT_RETRY_AFTER_MS;
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return clampRetryAfterMs(Number(trimmed) * 1000);
  }
  const parsedDateMs = Date.parse(trimmed);
  return Number.isFinite(parsedDateMs) ? clampRetryAfterMs(parsedDateMs - nowMs) : DEFAULT_RETRY_AFTER_MS;
}

function getUtcDayKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function getSecondsUntilNextUtcDay(nowMs: number): number {
  const d = new Date(nowMs);
  const nextMidnightMs = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0, 0);
  return Math.max(1, Math.ceil((nextMidnightMs - nowMs) / 1000));
}

function buildRateLimitedNotice(retryAfterSeconds: number, hasStaleCache: boolean): string {
  if (hasStaleCache) {
    return `Batas permintaan API MAGMA tercapai (429). Menampilkan data cache terakhir — coba lagi dalam ${retryAfterSeconds} detik.`;
  }
  return `Batas permintaan API MAGMA tercapai (429). Data sementara tidak tersedia — coba lagi dalam ${retryAfterSeconds} detik.`;
}

function extractUpstreamFailure(error: unknown): {
  status: number | null;
  retryAfterHeader: unknown;
  isTimeout: boolean;
} {
  if (error instanceof MagmaUpstreamError) {
    return { status: error.status, retryAfterHeader: error.retryAfterHeader, isTimeout: error.isTimeout };
  }
  if (typeof error === "object" && error !== null) {
    const record = error as {
      code?: unknown;
      name?: unknown;
      status?: unknown;
      response?: { status?: unknown; headers?: Record<string, unknown> };
    };
    const code = typeof record.code === "string" ? record.code : "";
    const name = typeof record.name === "string" ? record.name : "";
    const isTimeout =
      code === "ECONNABORTED" || code === "ETIMEDOUT" || name === "AbortError" || name === "TimeoutError";
    const status =
      typeof record.response?.status === "number"
        ? record.response.status
        : typeof record.status === "number"
          ? record.status
          : null;
    const headers = record.response?.headers;
    const retryAfterHeader = headers?.["retry-after"] ?? headers?.["Retry-After"] ?? null;
    return { status, retryAfterHeader, isTimeout };
  }
  return { status: null, retryAfterHeader: null, isTimeout: false };
}

export function createMagmaCacheEngine(options: MagmaCacheEngineOptions = {}): MagmaCacheEngine {
  const now = options.now ?? (() => Date.now());
  const maxEntries = Math.max(10, options.maxEntries ?? 500);
  const v2PerMinuteCap = Math.max(1, options.v2PerMinuteCap ?? 55);
  const v2PerDayCap = Math.max(1, options.v2PerDayCap ?? 4900);
  const myLocationPerSecondCap = Math.max(1, options.myLocationPerSecondCap ?? 50);

  const cacheMap = new Map<string, CacheEntry<unknown>>();
  const inFlightMap = new Map<string, Promise<MagmaExecutionResult<unknown>>>();

  const v2RateState = {
    cooldownUntilMs: 0,
    minuteTimestamps: [] as number[],
    utcDayKey: getUtcDayKey(now()),
    dayCount: 0,
  };
  const myLocationRateState = {
    cooldownUntilMs: 0,
    secondTimestamps: [] as number[],
  };

  function pruneAndSyncRateState(nowMs: number): void {
    v2RateState.minuteTimestamps = v2RateState.minuteTimestamps.filter((ts) => ts > nowMs - MINUTE_WINDOW_MS);
    const currentDayKey = getUtcDayKey(nowMs);
    if (currentDayKey !== v2RateState.utcDayKey) {
      v2RateState.utcDayKey = currentDayKey;
      v2RateState.dayCount = 0;
    }
    myLocationRateState.secondTimestamps = myLocationRateState.secondTimestamps.filter(
      (ts) => ts > nowMs - SECOND_WINDOW_MS
    );
  }

  function getBlockedRetryAfterSeconds(bucket: MagmaRateBucket, nowMs: number): number | null {
    pruneAndSyncRateState(nowMs);
    if (bucket === "v2") {
      if (nowMs < v2RateState.cooldownUntilMs) {
        return Math.max(1, Math.ceil((v2RateState.cooldownUntilMs - nowMs) / 1000));
      }
      if (v2RateState.minuteTimestamps.length >= v2PerMinuteCap) {
        return Math.max(1, Math.ceil((v2RateState.minuteTimestamps[0] + MINUTE_WINDOW_MS - nowMs) / 1000));
      }
      if (v2RateState.dayCount >= v2PerDayCap) {
        return getSecondsUntilNextUtcDay(nowMs);
      }
      return null;
    }
    if (nowMs < myLocationRateState.cooldownUntilMs) {
      return Math.max(1, Math.ceil((myLocationRateState.cooldownUntilMs - nowMs) / 1000));
    }
    return myLocationRateState.secondTimestamps.length >= myLocationPerSecondCap ? 1 : null;
  }

  function recordUpstreamAttempt(bucket: MagmaRateBucket, nowMs: number): void {
    pruneAndSyncRateState(nowMs);
    if (bucket === "v2") {
      v2RateState.minuteTimestamps.push(nowMs);
      v2RateState.dayCount += 1;
    } else {
      myLocationRateState.secondTimestamps.push(nowMs);
    }
  }

  function setCacheEntry<T>(key: string, value: T, fetchedAtMs: number, ttlMs: number): void {
    cacheMap.delete(key);
    cacheMap.set(key, { value, fetchedAtMs, expiresAtMs: fetchedAtMs + Math.max(0, ttlMs) });
    while (cacheMap.size > maxEntries) {
      const oldestKey = cacheMap.keys().next().value;
      if (oldestKey === undefined) break;
      cacheMap.delete(oldestKey);
    }
  }

  function makeStaleOrUnavailableResult<T>(
    key: string,
    sourceStatusOnStale: Extract<MagmaSourceStatus, "stale_rate_limited" | "stale_error">,
    httpStatusOnMiss: 429 | 502 | 504,
    retryAfterSeconds: number | null,
    noticeOnStale: string,
    noticeOnMiss: string,
    nowMs: number
  ): MagmaExecutionResult<T> {
    const stale = cacheMap.get(key) as CacheEntry<T> | undefined;
    if (stale !== undefined) {
      return {
        data: stale.value,
        sourceStatus: sourceStatusOnStale,
        fetchedAt: new Date(stale.fetchedAtMs).toISOString(),
        retryAfterSeconds,
        notice: noticeOnStale,
        httpStatus: 200,
      };
    }
    return {
      data: null,
      sourceStatus: "unavailable",
      fetchedAt: new Date(nowMs).toISOString(),
      retryAfterSeconds,
      notice: noticeOnMiss,
      httpStatus: httpStatusOnMiss,
    };
  }

  async function executeWithCache<T>({
    key,
    bucket,
    ttlMs,
    fetcher,
  }: ExecuteWithCacheParams<T>): Promise<MagmaExecutionResult<T>> {
    const nowMs = now();
    const cached = cacheMap.get(key) as CacheEntry<T> | undefined;
    if (cached !== undefined && nowMs < cached.expiresAtMs) {
      return {
        data: cached.value,
        sourceStatus: "cached",
        fetchedAt: new Date(cached.fetchedAtMs).toISOString(),
        retryAfterSeconds: null,
        notice: null,
        httpStatus: 200,
      };
    }

    const existingFlight = inFlightMap.get(key) as Promise<MagmaExecutionResult<T>> | undefined;
    if (existingFlight) return existingFlight;

    const blockedRetryAfter = getBlockedRetryAfterSeconds(bucket, nowMs);
    if (blockedRetryAfter !== null) {
      return makeStaleOrUnavailableResult<T>(
        key,
        "stale_rate_limited",
        429,
        blockedRetryAfter,
        buildRateLimitedNotice(blockedRetryAfter, true),
        buildRateLimitedNotice(blockedRetryAfter, false),
        nowMs
      );
    }

    const flightPromise = (async (): Promise<MagmaExecutionResult<T>> => {
      recordUpstreamAttempt(bucket, now());
      try {
        const data = await fetcher();
        const completedAtMs = now();
        setCacheEntry(key, data, completedAtMs, ttlMs);
        return {
          data,
          sourceStatus: "live",
          fetchedAt: new Date(completedAtMs).toISOString(),
          retryAfterSeconds: null,
          notice: null,
          httpStatus: 200,
        };
      } catch (error: unknown) {
        const errNowMs = now();
        const failure = extractUpstreamFailure(error);

        if (failure.status === 429) {
          const waitMs = parseRetryAfterMs(failure.retryAfterHeader, errNowMs);
          const cooldownUntilMs = errNowMs + waitMs;
          if (bucket === "v2") {
            v2RateState.cooldownUntilMs = Math.max(v2RateState.cooldownUntilMs, cooldownUntilMs);
          } else {
            myLocationRateState.cooldownUntilMs = Math.max(
              myLocationRateState.cooldownUntilMs,
              cooldownUntilMs
            );
          }
          const retryAfterSeconds = Math.max(1, Math.ceil(waitMs / 1000));
          return makeStaleOrUnavailableResult<T>(
            key,
            "stale_rate_limited",
            429,
            retryAfterSeconds,
            buildRateLimitedNotice(retryAfterSeconds, true),
            buildRateLimitedNotice(retryAfterSeconds, false),
            errNowMs
          );
        }

        const httpStatusOnMiss = failure.isTimeout ? 504 : 502;
        const missNotice = failure.isTimeout
          ? "Permintaan ke layanan MAGMA timeout. Data sementara tidak tersedia."
          : "Layanan MAGMA sedang tidak dapat dijangkau. Data sementara tidak tersedia.";
        return makeStaleOrUnavailableResult<T>(
          key,
          "stale_error",
          httpStatusOnMiss,
          null,
          "Layanan MAGMA sedang gangguan. Menampilkan data cache terakhir.",
          missNotice,
          errNowMs
        );
      } finally {
        inFlightMap.delete(key);
      }
    })();

    inFlightMap.set(key, flightPromise as Promise<MagmaExecutionResult<unknown>>);
    return flightPromise;
  }

  return {
    executeWithCache,
    clear: () => {
      cacheMap.clear();
      inFlightMap.clear();
      v2RateState.cooldownUntilMs = 0;
      v2RateState.minuteTimestamps = [];
      v2RateState.utcDayKey = getUtcDayKey(now());
      v2RateState.dayCount = 0;
      myLocationRateState.cooldownUntilMs = 0;
      myLocationRateState.secondTimestamps = [];
    },
    getRateSnapshot: () => {
      pruneAndSyncRateState(now());
      return {
        v2CooldownUntilMs: v2RateState.cooldownUntilMs,
        v2MinuteCount: v2RateState.minuteTimestamps.length,
        v2DayCount: v2RateState.dayCount,
        v2UtcDayKey: v2RateState.utcDayKey,
        myLocationCooldownUntilMs: myLocationRateState.cooldownUntilMs,
        myLocationSecondCount: myLocationRateState.secondTimestamps.length,
        cacheSize: cacheMap.size,
      };
    },
  };
}

export const magmaCacheEngine = createMagmaCacheEngine();
