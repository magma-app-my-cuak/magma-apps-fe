export class OriginGuardError extends Error {
  readonly status = 403;

  constructor(message = "Permintaan lintas origin tidak diizinkan.") {
    super(message);
    this.name = "OriginGuardError";
  }
}

function normalizeHost(rawHost: string | null): string | null {
  if (!rawHost) return null;
  const first = rawHost.split(",")[0]?.trim().toLowerCase();
  return first && first.length > 0 ? first : null;
}

function extractHostFromUrl(rawUrl: string | null): string | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl).host.toLowerCase();
  } catch {
    return null;
  }
}

export function assertSameOrigin(request: Request): void {
  const originHeader = request.headers.get("origin");
  const refererHeader = request.headers.get("referer");

  if (!originHeader && !refererHeader) {
    return;
  }

  const expectedHost =
    normalizeHost(request.headers.get("x-forwarded-host")) ??
    normalizeHost(request.headers.get("host")) ??
    extractHostFromUrl(request.url);

  if (!expectedHost) {
    throw new OriginGuardError("Host asal permintaan tidak dapat diverifikasi.");
  }

  if (originHeader) {
    const originHost = extractHostFromUrl(originHeader);
    if (!originHost || originHost !== expectedHost) {
      throw new OriginGuardError(
        "Origin permintaan tidak cocok dengan host aplikasi."
      );
    }
    return;
  }

  if (refererHeader) {
    const refererHost = extractHostFromUrl(refererHeader);
    if (!refererHost || refererHost !== expectedHost) {
      throw new OriginGuardError(
        "Referer permintaan tidak cocok dengan host aplikasi."
      );
    }
  }
}
