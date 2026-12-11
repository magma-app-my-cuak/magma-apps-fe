import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { OPERATOR_PROFILES } from "@/lib/data/simulationDataset";
import { loginPayloadSchema } from "@/lib/validation/schemas";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Format permintaan tidak valid." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const parsed = loginPayloadSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Data login tidak valid.";
    return NextResponse.json(
      { message: firstIssue },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const profile = OPERATOR_PROFILES[parsed.data.scenarioProfile];

  if (profile.role !== "operator") {
    return NextResponse.json(
      {
        message:
          "Akses ditolak: akun aplikasi mobile tidak memiliki izin operator Command Center.",
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const response = NextResponse.json(
    {
      operator: {
        ...profile,
        email: parsed.data.identifier,
      },
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );

  const isHttps =
    request.headers.get("x-forwarded-proto") === "https" ||
    request.url.startsWith("https://");

  response.cookies.set(SESSION_COOKIE_NAME, parsed.data.scenarioProfile, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 60 * 60 * 8,
  });

  return response;
}
