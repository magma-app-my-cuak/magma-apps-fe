import {
  computePointDistanceKm,
  isValidCoordinatePair,
} from "@/lib/geo/distanceCalc";
import type {
  MagmaEarthquakeItem,
  MagmaVolcanoItem,
  NearestEarthquakeResult,
  NearestVolcanoResult,
} from "@/types/magma";

export function findNearestVolcano(
  lat: number,
  lng: number,
  volcanoes: readonly MagmaVolcanoItem[]
): NearestVolcanoResult | null {
  if (!isValidCoordinatePair(lat, lng) || volcanoes.length === 0) {
    return null;
  }

  let best: NearestVolcanoResult | null = null;

  for (const volcano of volcanoes) {
    const distanceKm = computePointDistanceKm(
      lat,
      lng,
      volcano.latitude,
      volcano.longitude
    );
    if (distanceKm === null) {
      continue;
    }

    if (
      best === null ||
      distanceKm < best.distanceKm ||
      (distanceKm === best.distanceKm &&
        volcano.code.localeCompare(best.volcano.code, "en") < 0)
    ) {
      best = { volcano, distanceKm };
    }
  }

  return best;
}

export function findNearestEarthquake(
  lat: number,
  lng: number,
  earthquakes: readonly MagmaEarthquakeItem[]
): NearestEarthquakeResult | null {
  if (!isValidCoordinatePair(lat, lng) || earthquakes.length === 0) {
    return null;
  }

  let best: NearestEarthquakeResult | null = null;

  for (const earthquake of earthquakes) {
    const distanceKm = computePointDistanceKm(
      lat,
      lng,
      earthquake.latitude,
      earthquake.longitude
    );
    if (distanceKm === null) {
      continue;
    }

    if (best === null || distanceKm < best.distanceKm) {
      best = { earthquake, distanceKm };
      continue;
    }

    if (distanceKm === best.distanceKm) {
      const dateCmp = earthquake.localDatetime.localeCompare(
        best.earthquake.localDatetime,
        "en"
      );
      if (
        dateCmp > 0 ||
        (dateCmp === 0 &&
          earthquake.id.localeCompare(best.earthquake.id, "en") < 0)
      ) {
        best = { earthquake, distanceKm };
      }
    }
  }

  return best;
}
