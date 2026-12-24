import { NextResponse, type NextRequest } from "next/server";

/** Adds a per-request Content Security Policy. Access control lives in lib/session.ts, not here. */
export function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const development = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'", // positioned menus and dialogs set style attributes
    "img-src 'self' data: blob:", // blob: shows a picture before it is uploaded
    "font-src 'self'",
    `connect-src 'self'${development ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("content-security-policy", policy);
  headers.set("x-path", request.nextUrl.pathname + request.nextUrl.search);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("content-security-policy", policy);
  return response;
}

// Files set their own stricter policy, and a request that passes through here is cut off at 10 MB.
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|api/internal/files).*)"] };
