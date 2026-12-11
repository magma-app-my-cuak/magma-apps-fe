"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  checkMyLocation,
  isMagmaRequestAborted,
} from "@/features/monitoring/services/magmaService";
import { isWithinIndonesiaBounds } from "@/lib/geo/indonesiaBounds";
import type {
  CheckedMapLocation,
  MagmaSourceStatus,
  MyLocationExposureResult,
} from "@/types/magma";

const OUT_OF_BOUNDS_MESSAGE =
  "Koordinat di luar wilayah Indonesia (lat -11.5..6.5, lng 94.5..141.5).";
const RAPID_CLICK_THROTTLE_MS = 200;

export interface MyLocationCheckMeta {
  sourceStatus: MagmaSourceStatus;
  fetchedAt: string | null;
  retryAfterSeconds: number | null;
  notice: string | null;
  httpStatus: number | null;
}

export function useMyLocationCheck() {
  const [checkedLocation, setCheckedLocation] =
    useState<CheckedMapLocation | null>(null);
  const [exposure, setExposure] = useState<MyLocationExposureResult | null>(
    null
  );
  const [statusMeta, setStatusMeta] = useState<MyLocationCheckMeta | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [outOfBoundsError, setOutOfBoundsError] = useState<string | null>(null);
  const [geolocationError, setGeolocationError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const lastTriggerAtRef = useRef<number>(0);
  const lastCoordsKeyRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const checkCoordinates = useCallback(
    async (lat: number, lng: number, label?: string | null) => {
      setGeolocationError(null);

      if (!isWithinIndonesiaBounds(lat, lng)) {
        abortRef.current?.abort();
        setIsChecking(false);
        setCheckedLocation(null);
        setExposure(null);
        setStatusMeta(null);
        setOutOfBoundsError(OUT_OF_BOUNDS_MESSAGE);
        return;
      }

      const now = Date.now();
      const coordsKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
      if (
        now - lastTriggerAtRef.current < RAPID_CLICK_THROTTLE_MS &&
        lastCoordsKeyRef.current !== null
      ) {
        return;
      }
      lastTriggerAtRef.current = now;
      lastCoordsKeyRef.current = coordsKey;

      setOutOfBoundsError(null);
      setCheckedLocation({ lat, lng, label: label ?? null });

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsChecking(true);

      try {
        const res = await checkMyLocation(lat, lng, controller.signal);
        if (controller.signal.aborted) return;

        if (res.httpStatus === 400 || res.errorCode === "OUT_OF_BOUNDS") {
          setCheckedLocation(null);
          setExposure(null);
          setStatusMeta(null);
          setOutOfBoundsError(res.notice ?? OUT_OF_BOUNDS_MESSAGE);
          return;
        }

        if (res.data) {
          setExposure(res.data);
        } else {
          setExposure(null);
        }

        setStatusMeta({
          sourceStatus: res.sourceStatus,
          fetchedAt: res.fetchedAt,
          retryAfterSeconds: res.retryAfterSeconds,
          notice: res.notice,
          httpStatus: res.httpStatus,
        });
      } catch (error: unknown) {
        if (!isMagmaRequestAborted(error) && !controller.signal.aborted) {
          setExposure(null);
          setStatusMeta({
            sourceStatus: "unavailable",
            fetchedAt: new Date().toISOString(),
            retryAfterSeconds: null,
            notice:
              "Gagal memeriksa paparan lokasi geohazard. Silakan coba lagi.",
            httpStatus: 502,
          });
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsChecking(false);
        }
      }
    },
    []
  );

  const requestBrowserGeolocation = useCallback(() => {
    setGeolocationError(null);
    setOutOfBoundsError(null);

    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeolocationError(
        "Browser Anda tidak mendukung geolokasi perangkat. Klik langsung pada peta untuk memeriksa koordinat."
      );
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        const accuracyLabel = Number.isFinite(position.coords.accuracy)
          ? ` (±${Math.round(position.coords.accuracy)} m)`
          : "";
        void checkCoordinates(
          position.coords.latitude,
          position.coords.longitude,
          `Lokasi GPS Perangkat${accuracyLabel}`
        );
      },
      (geoError) => {
        setIsLocating(false);
        if (geoError.code === 1) {
          setGeolocationError(
            "Izin lokasi ditolak oleh browser. Anda tetap dapat mengklik titik mana saja pada peta Indonesia."
          );
        } else if (geoError.code === 2) {
          setGeolocationError(
            "Posisi GPS perangkat tidak tersedia saat ini. Silakan klik titik pada peta."
          );
        } else if (geoError.code === 3) {
          setGeolocationError(
            "Permintaan lokasi GPS melewati batas waktu (timeout). Silakan coba lagi atau klik peta."
          );
        } else {
          setGeolocationError(
            "Tidak dapat memperoleh lokasi GPS perangkat. Silakan klik titik pada peta."
          );
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  }, [checkCoordinates]);

  const clearLocationCheck = useCallback(() => {
    abortRef.current?.abort();
    setCheckedLocation(null);
    setExposure(null);
    setStatusMeta(null);
    setOutOfBoundsError(null);
    setGeolocationError(null);
    setIsChecking(false);
  }, []);

  return {
    checkedLocation,
    exposure,
    statusMeta,
    isChecking,
    isLocating,
    outOfBoundsError,
    geolocationError,
    checkCoordinates,
    requestBrowserGeolocation,
    clearLocationCheck,
  };
}
