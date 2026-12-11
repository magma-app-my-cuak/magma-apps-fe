import { NextResponse } from "next/server";
import { getOperatorSession } from "@/lib/auth/session";
import { magmaClient, toMagmaBffBody, toMagmaBffHeaders } from "@/lib/api/external/magmaClient";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

export async function GET() {
  const session = await getOperatorSession();
  if (!session || session.role !== "operator") {
    return NextResponse.json(
      { message: "Sesi operator tidak aktif atau tidak berwenang." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const result = await magmaClient.getGunungApiDashboard();
  return NextResponse.json(toMagmaBffBody(result), {
    status: result.httpStatus,
    headers: toMagmaBffHeaders(result, NO_STORE_HEADERS),
  });
}
