import { NextResponse } from "next/server";
import { getOperatorSession } from "@/lib/auth/session";
import { magmaClient, toMagmaBffBody, toMagmaBffHeaders } from "@/lib/api/external/magmaClient";
import { parseIndonesiaCoordinates } from "@/lib/geo/indonesiaBounds";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

export async function GET(request: Request) {
  const session = await getOperatorSession();
  if (!session || session.role !== "operator") {
    return NextResponse.json(
      { message: "Sesi operator tidak aktif atau tidak berwenang." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const { searchParams } = new URL(request.url);
  const coords = parseIndonesiaCoordinates(
    searchParams.get("lat"),
    searchParams.get("lng")
  );
  if (!coords) {
    return NextResponse.json(
      {
        message:
          "Koordinat di luar wilayah Indonesia (lat -11.5..6.5, lng 94.5..141.5).",
        code: "OUT_OF_BOUNDS",
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const result = await magmaClient.getMyLocationExposure(coords.lat, coords.lng);
  return NextResponse.json(toMagmaBffBody(result), {
    status: result.httpStatus,
    headers: toMagmaBffHeaders(result, NO_STORE_HEADERS),
  });
}
