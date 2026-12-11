import { NextResponse } from "next/server";
import { getOperatorSession } from "@/lib/auth/session";
import { magmaClient, toMagmaBffBody, toMagmaBffHeaders } from "@/lib/api/external/magmaClient";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

function parsePageParam(rawPage: string | null): number | null {
  if (rawPage === null || rawPage.trim().length === 0) {
    return 1;
  }
  const trimmed = rawPage.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const page = Number.parseInt(trimmed, 10);
  return page >= 1 && page <= 10 ? page : null;
}

export async function GET(request: Request) {
  const session = await getOperatorSession();
  if (!session || session.role !== "operator") {
    return NextResponse.json(
      { message: "Sesi operator tidak aktif atau tidak berwenang." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const { searchParams } = new URL(request.url);
  const page = parsePageParam(searchParams.get("page"));
  if (page === null) {
    return NextResponse.json(
      { message: "Parameter halaman tidak valid (harus bilangan bulat 1..10)." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const result = await magmaClient.getEarthquakeList(page);
  return NextResponse.json(toMagmaBffBody(result), {
    status: result.httpStatus,
    headers: toMagmaBffHeaders(result, NO_STORE_HEADERS),
  });
}
