import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "cuak_operator_session";
const VALID_OPERATOR_SESSIONS = new Set([
  "operator_lumajang",
  "operator_sleman",
]);

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/monitoring",
  "/families",
  "/broadcast",
  "/analysis",
];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const hasOperatorSession =
    typeof sessionCookie === "string" &&
    VALID_OPERATOR_SESSIONS.has(sessionCookie);

  if (pathname === "/") {
    return NextResponse.redirect(
      new URL(hasOperatorSession ? "/dashboard" : "/login", request.url)
    );
  }

  if (pathname === "/login" && hasOperatorSession) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  if (isProtectedPath(pathname)) {
    if (!hasOperatorSession) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    const response = NextResponse.next();
    response.headers.set(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, private"
    );
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/login",
    "/dashboard/:path*",
    "/monitoring/:path*",
    "/families/:path*",
    "/broadcast/:path*",
    "/analysis/:path*",
  ],
};
