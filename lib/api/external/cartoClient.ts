import axios, { type AxiosInstance } from "axios";
import { createExternalClient } from "@/lib/api/external/createExternalClient";
import type { ParsedCartoTileParams } from "@/lib/geo/cartoTileParams";

const CARTO_TILE_SUBDOMAINS = ["a", "b", "c", "d"] as const;
const ALLOWED_RASTER_CONTENT_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const CARTO_TILE_CLIENTS = CARTO_TILE_SUBDOMAINS.map((shard) =>
  createExternalClient(
    `https://${shard}.basemaps.cartocdn.com`,
    "CARTO_TILE_BASE_URL",
    { Accept: "image/png,image/jpeg,image/webp" }
  )
);

export interface CartoTileResult {
  bytes: Uint8Array;
  contentType: string;
}

function getCartoApiKey(): string | undefined {
  const raw = process.env.CARTO_API_KEY?.trim() || "";
  return raw.length > 0 ? raw : undefined;
}

export async function fetchCartoPositronTile(
  { z, x, y, retina }: ParsedCartoTileParams,
  options?: { client?: AxiosInstance }
): Promise<CartoTileResult> {
  const shardIndex = (z + x + y) % CARTO_TILE_CLIENTS.length;
  const client = options?.client ?? CARTO_TILE_CLIENTS[shardIndex];
  const retinaSuffix = retina ? "@2x" : "";
  const upstreamPath = `/light_all/${z}/${x}/${y}${retinaSuffix}.png`;
  const apiKey = getCartoApiKey();

  try {
    const response = await client.get<ArrayBuffer>(upstreamPath, {
      params: apiKey ? { key: apiKey } : undefined,
      responseType: "arraybuffer",
      timeout: 10000,
    });

    const rawHeaderType = response.headers["content-type"];
    const contentType =
      typeof rawHeaderType === "string"
        ? (rawHeaderType.split(";")[0]?.trim().toLowerCase() ?? "")
        : "";
    if (!ALLOWED_RASTER_CONTENT_TYPES.has(contentType)) {
      throw new CartoTileError(502, "Format tile basemap CARTO tidak valid.");
    }

    const bytes = new Uint8Array(response.data);
    if (bytes.byteLength === 0) {
      throw new CartoTileError(502, "Payload tile basemap CARTO kosong.");
    }

    return {
      bytes,
      contentType,
    };
  } catch (error: unknown) {
    if (error instanceof CartoTileError) {
      throw error;
    }
    if (axios.isAxiosError(error) && error.code === "ECONNABORTED") {
      throw new CartoTileError(504, "Permintaan tile basemap CARTO timeout.");
    }
    throw new CartoTileError(
      502,
      "Tile basemap CARTO sedang tidak dapat dijangkau."
    );
  }
}

export class CartoTileError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
