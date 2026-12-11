import { NextResponse } from "next/server";
import { isLocalhostRequest } from "@/lib/auth/localhostGuard";
import { assertSameOrigin, OriginGuardError } from "@/lib/auth/originGuard";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { OPERATOR_PROFILES } from "@/lib/data/simulationDataset";
import {
  localhostAutoLoginSchema,
  loginPayloadSchema,
} from "@/lib/validation/schemas";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
  } catch (error: unknown) {
    if (error instanceof OriginGuardError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status, headers: NO_STORE_HEADERS }
      );
    }
    throw error;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Format permintaan tidak valid." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const isAutoLoginRequest =
    typeof body === "object" &&
    body !== null &&
    "autoLogin" in body &&
    (body as { autoLogin?: unknown }).autoLogin === true;

  let scenarioProfile: keyof typeof OPERATOR_PROFILES;
  let identifier: string;

  if (isAutoLoginRequest) {
    if (!isLocalhostRequest(request)) {
      return NextResponse.json(
        { message: "Auto-login hanya tersedia di lingkungan localhost." },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const parsedAuto = localhostAutoLoginSchema.safeParse(body);
    if (!parsedAuto.success) {
      const firstIssue =
        parsedAuto.error.issues[0]?.message ?? "Data auto-login tidak valid.";
      return NextResponse.json(
        { message: firstIssue },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    scenarioProfile = parsedAuto.data.scenarioProfile;
    identifier = OPERATOR_PROFILES[scenarioProfile].email;
  } else {
    const parsed = loginPayloadSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue =
        parsed.error.issues[0]?.message ?? "Data login tidak valid.";
      return NextResponse.json(
        { message: firstIssue },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    scenarioProfile = parsed.data.scenarioProfile;
    identifier = parsed.data.identifier;
  }

  const profile = OPERATOR_PROFILES[scenarioProfile];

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
        email: identifier,
      },
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );

  const isHttps =
    request.headers.get("x-forwarded-proto") === "https" ||
    request.url.startsWith("https://");

  response.cookies.set(SESSION_COOKIE_NAME, scenarioProfile, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 60 * 60 * 8,
  });

  return response;
}
