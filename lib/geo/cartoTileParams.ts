export interface ParsedCartoTileParams {
  z: number;
  x: number;
  y: number;
  retina: boolean;
}

const TILE_INDEX_REGEX = /^\d{1,7}$/;
const TILE_Y_FILE_REGEX = /^(\d{1,7})(@2x)?\.png$/;

export const CARTO_PROXY_MIN_ZOOM = 0;
export const CARTO_PROXY_MAX_ZOOM = 20;

export function parseCartoTileParams(
  rawZ: string,
  rawX: string,
  rawYFile: string
): ParsedCartoTileParams | null {
  if (
    !TILE_INDEX_REGEX.test(rawZ) ||
    !TILE_INDEX_REGEX.test(rawX)
  ) {
    return null;
  }

  const yMatch = TILE_Y_FILE_REGEX.exec(rawYFile);
  if (!yMatch) {
    return null;
  }

  const z = Number.parseInt(rawZ, 10);
  const x = Number.parseInt(rawX, 10);
  const y = Number.parseInt(yMatch[1], 10);
  const retina = Boolean(yMatch[2]);

  if (
    !Number.isSafeInteger(z) ||
    !Number.isSafeInteger(x) ||
    !Number.isSafeInteger(y) ||
    z < CARTO_PROXY_MIN_ZOOM ||
    z > CARTO_PROXY_MAX_ZOOM
  ) {
    return null;
  }

  const maxCoord = 2 ** z;
  if (x < 0 || x >= maxCoord || y < 0 || y >= maxCoord) {
    return null;
  }

  return { z, x, y, retina };
}
