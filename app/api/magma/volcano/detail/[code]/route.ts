import { NextResponse } from "next/server";
import { getOperatorSession } from "@/lib/auth/session";
import { magmaClient, toMagmaBffBody, toMagmaBffHeaders } from "@/lib/api/external/magmaClient";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

const VOLCANO_CODE_REGEX = /^[A-Z0-9]{2,6}$/;

export async function GET(
  _request: Request,
  context: {
    params: Promise<{ code: string }>;
  }
) {
  const session = await getOperatorSession();
  if (!session || session.role !== "operator") {
    return NextResponse.json(
      { message: "Sesi operator tidak aktif atau tidak berwenang." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const { code } = await context.params;
  const trimmedCode = typeof code === "string" ? code.trim() : "";
  if (!VOLCANO_CODE_REGEX.test(trimmedCode)) {
    return NextResponse.json(
      { message: "Kode gunung api tidak valid." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const result = await magmaClient.getVolcanoDetail(trimmedCode);
  return NextResponse.json(toMagmaBffBody(result), {
    status: result.httpStatus,
    headers: toMagmaBffHeaders(result, NO_STORE_HEADERS),
  });
}
