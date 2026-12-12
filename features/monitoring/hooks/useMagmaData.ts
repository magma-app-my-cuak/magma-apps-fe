"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  fetchEarthquakes,
  fetchGunungApiDashboard,
  fetchLatestEarthquake,
  fetchVolcanoDetail,
  fetchVolcanoList,
  fetchVolcanoStatusDate,
  isMagmaRequestAborted,
  type MagmaServiceResult,
} from "@/features/monitoring/services/magmaService";
import type {
  MagmaEarthquakeItem,
  MagmaGunungApiDashboard,
  MagmaSourceStatus,
  MagmaStatusDateSummary,
  MagmaVolcanoDetail,
  MagmaVolcanoItem,
} from "@/types/magma";

export interface DatasetStatusMeta {
  sourceStatus: MagmaSourceStatus;
  fetchedAt: string | null;
  retryAfterSeconds: number | null;
  notice: string | null;
  httpStatus: number | null;
}

const INITIAL_META: DatasetStatusMeta = {
  sourceStatus: "live",
  fetchedAt: null,
  retryAfterSeconds: null,
  notice: null,
  httpStatus: null,
};

function toMeta<T>(res: MagmaServiceResult<T>): DatasetStatusMeta {
  return {
    sourceStatus: res.sourceStatus,
    fetchedAt: res.fetchedAt,
    retryAfterSeconds: res.retryAfterSeconds,
    notice: res.notice,
    httpStatus: res.httpStatus,
  };
}

export interface MagmaCombinedStatus {
  sourceStatus: MagmaSourceStatus;
  retryAfterSeconds: number | null;
  notice: string | null;
  fetchedAt: string | null;
  hasAnyData: boolean;
  allUnavailable: boolean;
  isDegraded: boolean;
}

export function useMagmaData(refreshTick?: number) {
  const [volcanoes, setVolcanoes] = useState<MagmaVolcanoItem[]>([]);
  const [statusDate, setStatusDate] = useState<MagmaStatusDateSummary | null>(null);
  const [gunungApiDashboard, setGunungApiDashboard] =
    useState<MagmaGunungApiDashboard | null>(null);
  const [earthquakeList, setEarthquakeList] = useState<MagmaEarthquakeItem[]>([]);
  const [latestEarthquake, setLatestEarthquake] =
    useState<MagmaEarthquakeItem | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [metaMap, setMetaMap] = useState<{
    volcanoes: DatasetStatusMeta;
    statusDate: DatasetStatusMeta;
    dashboard: DatasetStatusMeta;
    earthquakes: DatasetStatusMeta;
    latestEarthquake: DatasetStatusMeta;
  }>({
    volcanoes: INITIAL_META,
    statusDate: INITIAL_META,
    dashboard: INITIAL_META,
    earthquakes: INITIAL_META,
    latestEarthquake: INITIAL_META,
  });

  const [selectedVolcanoCode, setSelectedVolcanoCode] = useState<string | null>(null);
  const [selectedEarthquakeId, setSelectedEarthquakeId] = useState<string | null>(null);
  const [volcanoDetail, setVolcanoDetail] = useState<MagmaVolcanoDetail | null>(null);
  const [volcanoDetailLoading, setVolcanoDetailLoading] = useState(false);
  const [volcanoDetailMeta, setVolcanoDetailMeta] =
    useState<DatasetStatusMeta | null>(null);

  const feedAbortRef = useRef<AbortController | null>(null);
  const detailAbortRef = useRef<AbortController | null>(null);
  const detailInFlightCodeRef = useRef<string | null>(null);
  const lastDetailClickRef = useRef<{ code: string; at: number } | null>(null);
  const volcanoDetailRef = useRef<MagmaVolcanoDetail | null>(null);
  const volcanoDetailMetaRef = useRef<DatasetStatusMeta | null>(null);
  const lastHandledTickRef = useRef<number | undefined>(refreshTick);

  const loadAllFeeds = useCallback(async (signal: AbortSignal) => {
    try {
      const [
        volcanoRes,
        statusDateRes,
        dashboardRes,
        earthquakesRes,
        latestEqRes,
      ] = await Promise.all([
        fetchVolcanoList(signal),
        fetchVolcanoStatusDate(signal),
        fetchGunungApiDashboard(signal),
        fetchEarthquakes(1, signal),
        fetchLatestEarthquake(signal),
      ]);

      if (signal.aborted) return;

      if (volcanoRes.data) setVolcanoes(volcanoRes.data);
      if (statusDateRes.data) setStatusDate(statusDateRes.data);
      if (dashboardRes.data) setGunungApiDashboard(dashboardRes.data);
      if (earthquakesRes.data) setEarthquakeList(earthquakesRes.data);
      if (latestEqRes.data) setLatestEarthquake(latestEqRes.data);

      setMetaMap({
        volcanoes: toMeta(volcanoRes),
        statusDate: toMeta(statusDateRes),
        dashboard: toMeta(dashboardRes),
        earthquakes: toMeta(earthquakesRes),
        latestEarthquake: toMeta(latestEqRes),
      });
    } catch (error: unknown) {
      if (!isMagmaRequestAborted(error)) {
        setMetaMap((prev) => ({
          ...prev,
          volcanoes: {
            ...prev.volcanoes,
            sourceStatus: prev.volcanoes.fetchedAt ? "stale_error" : "unavailable",
            notice: "Gagal memuat feed data MAGMA.",
          },
        }));
      }
    } finally {
      if (!signal.aborted) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    feedAbortRef.current = controller;
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) {
        return loadAllFeeds(controller.signal);
      }
      return undefined;
    });
    return () => {
      controller.abort();
      detailAbortRef.current?.abort();
    };
  }, [loadAllFeeds]);

  const refresh = useCallback(() => {
    feedAbortRef.current?.abort();
    const controller = new AbortController();
    feedAbortRef.current = controller;
    setIsRefreshing(true);
    void loadAllFeeds(controller.signal);
  }, [loadAllFeeds]);

  useEffect(() => {
    if (refreshTick === undefined || refreshTick === lastHandledTickRef.current) {
      return;
    }
    lastHandledTickRef.current = refreshTick;
    const timer = window.setTimeout(() => {
      refresh();
    }, 0);
    return () => {
      window.clearTimeout(timer);
    };
  }, [refreshTick, refresh]);

  const loadVolcanoDetail = useCallback(
    async (code: string, options?: { force?: boolean }) => {
      const normalized = code.trim().toUpperCase();
      if (!normalized) return;

      const now = Date.now();
      if (
        !options?.force &&
        lastDetailClickRef.current &&
        lastDetailClickRef.current.code === normalized &&
        now - lastDetailClickRef.current.at < 250
      ) {
        return;
      }
      lastDetailClickRef.current = { code: normalized, at: now };

      setSelectedVolcanoCode(normalized);

      if (!options?.force && detailInFlightCodeRef.current === normalized) {
        return;
      }

      if (
        !options?.force &&
        volcanoDetailRef.current?.code === normalized &&
        volcanoDetailMetaRef.current?.sourceStatus !== "unavailable"
      ) {
        return;
      }

      detailAbortRef.current?.abort();
      const controller = new AbortController();
      detailAbortRef.current = controller;
      detailInFlightCodeRef.current = normalized;
      setVolcanoDetailLoading(true);

      try {
        const res = await fetchVolcanoDetail(normalized, controller.signal);
        if (controller.signal.aborted) return;

        if (res.data) {
          volcanoDetailRef.current = res.data;
          setVolcanoDetail(res.data);
        } else if (volcanoDetailRef.current?.code !== normalized) {
          volcanoDetailRef.current = null;
          setVolcanoDetail(null);
        }
        const nextMeta = toMeta(res);
        volcanoDetailMetaRef.current = nextMeta;
        setVolcanoDetailMeta(nextMeta);
      } catch (error: unknown) {
        if (!isMagmaRequestAborted(error) && !controller.signal.aborted) {
          const errMeta: DatasetStatusMeta = {
            sourceStatus: "unavailable",
            fetchedAt: new Date().toISOString(),
            retryAfterSeconds: null,
            notice: `Gagal memuat detail laporan gunung api ${normalized}.`,
            httpStatus: 502,
          };
          volcanoDetailMetaRef.current = errMeta;
          setVolcanoDetailMeta(errMeta);
        }
      } finally {
        if (detailInFlightCodeRef.current === normalized) {
          detailInFlightCodeRef.current = null;
        }
        if (!controller.signal.aborted) {
          setVolcanoDetailLoading(false);
        }
      }
    },
    []
  );

  const earthquakes = useMemo(() => {
    if (!latestEarthquake) return earthquakeList;
    if (earthquakeList.some((eq) => eq.id === latestEarthquake.id)) {
      return earthquakeList;
    }
    return [latestEarthquake, ...earthquakeList];
  }, [earthquakeList, latestEarthquake]);

  const combinedStatus = useMemo<MagmaCombinedStatus>(() => {
    const metas = Object.values(metaMap);
    const hasAnyData =
      volcanoes.length > 0 ||
      earthquakes.length > 0 ||
      statusDate !== null ||
      gunungApiDashboard !== null;
    const allUnavailable =
      !isLoading &&
      !hasAnyData &&
      metas.every((m) => m.sourceStatus === "unavailable");

    const rateLimited = metas.find(
      (m) => m.sourceStatus === "stale_rate_limited" || m.httpStatus === 429
    );
    const staleErr = metas.find((m) => m.sourceStatus === "stale_error");
    const unavailable = metas.find((m) => m.sourceStatus === "unavailable");
    const cached = metas.find((m) => m.sourceStatus === "cached");

    const retryCandidates = metas
      .map((m) => m.retryAfterSeconds)
      .filter((v): v is number => typeof v === "number" && v > 0);
    const retryAfterSeconds =
      retryCandidates.length > 0 ? Math.max(...retryCandidates) : null;

    const latestFetched =
      metas
        .map((m) => m.fetchedAt)
        .filter((v): v is string => typeof v === "string")
        .sort()
        .at(-1) ?? null;

    if (rateLimited) {
      return {
        sourceStatus: hasAnyData ? "stale_rate_limited" : "unavailable",
        retryAfterSeconds,
        notice:
          rateLimited.notice ??
          `Batas permintaan API MAGMA tercapai (429).${hasAnyData ? " Menampilkan data cache terakhir." : ""}${retryAfterSeconds ? ` Coba lagi dalam ${retryAfterSeconds} detik.` : ""}`,
        fetchedAt: latestFetched,
        hasAnyData,
        allUnavailable,
        isDegraded: true,
      };
    }

    if (staleErr) {
      return {
        sourceStatus: "stale_error",
        retryAfterSeconds: null,
        notice:
          staleErr.notice ??
          "Layanan MAGMA sedang gangguan. Menampilkan data cache terakhir.",
        fetchedAt: latestFetched,
        hasAnyData,
        allUnavailable,
        isDegraded: true,
      };
    }

    if (unavailable) {
      return {
        sourceStatus: hasAnyData ? "stale_error" : "unavailable",
        retryAfterSeconds,
        notice:
          unavailable.notice ??
          (hasAnyData
            ? "Sebagian feed MAGMA sementara tidak tersedia; data lain tetap ditampilkan."
            : "Data feed MAGMA sementara tidak tersedia."),
        fetchedAt: latestFetched,
        hasAnyData,
        allUnavailable,
        isDegraded: true,
      };
    }

    return {
      sourceStatus: cached ? "cached" : "live",
      retryAfterSeconds: null,
      notice: null,
      fetchedAt: latestFetched,
      hasAnyData,
      allUnavailable: false,
      isDegraded: false,
    };
  }, [metaMap, volcanoes.length, earthquakes.length, statusDate, gunungApiDashboard, isLoading]);

  return {
    volcanoes,
    statusDate,
    gunungApiDashboard,
    earthquakes,
    latestEarthquake,
    isLoading,
    isRefreshing,
    metaMap,
    combinedStatus,
    refresh,
    selectedVolcanoCode,
    setSelectedVolcanoCode,
    selectedEarthquakeId,
    setSelectedEarthquakeId,
    volcanoDetail,
    volcanoDetailLoading,
    volcanoDetailMeta,
    loadVolcanoDetail,
  };
}
