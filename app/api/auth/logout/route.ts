import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { assertSameOrigin, OriginGuardError } from "@/lib/auth/originGuard";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
  } catch (error: unknown) {
    return NextResponse.json(
      {
        message:
          error instanceof OriginGuardError
            ? error.message
            : "Origin permintaan tidak diizinkan.",
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const isHttps =
    request.headers.get("x-forwarded-proto") === "https" ||
    request.url.startsWith("https://");

  const response = NextResponse.json(
    { ok: true },
    {
      status: 200,
      headers: NO_STORE_HEADERS,
    }
  );

  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 0,
  });

  return response;
}
