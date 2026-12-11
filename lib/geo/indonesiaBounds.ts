export const INDONESIA_BOUNDS = {
  minLat: -11.5,
  maxLat: 6.5,
  minLng: 94.5,
  maxLng: 141.5,
} as const;

export interface IndonesiaCoordinatePair {
  lat: number;
  lng: number;
}

export function isWithinIndonesiaBounds(lat: number, lng: number): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= INDONESIA_BOUNDS.minLat &&
    lat <= INDONESIA_BOUNDS.maxLat &&
    lng >= INDONESIA_BOUNDS.minLng &&
    lng <= INDONESIA_BOUNDS.maxLng
  );
}

export function parseIndonesiaCoordinates(
  rawLat: unknown,
  rawLng: unknown
): IndonesiaCoordinatePair | null {
  if (typeof rawLat !== "string" || typeof rawLng !== "string") {
    return null;
  }

  const trimmedLat = rawLat.trim();
  const trimmedLng = rawLng.trim();
  if (trimmedLat.length === 0 || trimmedLng.length === 0) {
    return null;
  }

  const lat = Number(trimmedLat);
  const lng = Number(trimmedLng);

  if (!isWithinIndonesiaBounds(lat, lng)) {
    return null;
  }

  return { lat, lng };
}
