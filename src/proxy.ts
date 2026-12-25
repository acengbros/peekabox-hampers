import { NextRequest, NextResponse } from "next/server";
import { parseSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";

const BLOCKED_LOGIN_PREFIXES = ["/login", "/admin", "/akses-tim", "/register", "/signup"];
const INTERNAL_PREFIXES = [
  "/dashboard",
  "/packing",
  "/inventory",
  "/kalkulator",
  "/audit",
  "/users",
  "/activity-logs",
  "/archive",
  "/orders",
  "/editions",
  "/finance",
  "/print",
  "/peekamin",
  "/wa-bot",
];

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Bebaskan seluruh endpoint webhook dari pengecekan auth/session
  if (pathname.startsWith("/api/webhook")) {
    return NextResponse.next();
  }

  // 1. Blokir route login umum (/login, /admin, /akses-tim) -> 404 Not Found
  if (matchesPrefix(pathname, BLOCKED_LOGIN_PREFIXES)) {
    return NextResponse.rewrite(new URL("/__blocked_404__", request.url), {
      status: 404,
    });
  }

  // 2. Proteksi route internal -> tanpa sesi valid, redirect ke "/" (bukan /bmth)
  if (matchesPrefix(pathname, INTERNAL_PREFIXES)) {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = token ? parseSessionToken(token) : null;
    if (!session) {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
