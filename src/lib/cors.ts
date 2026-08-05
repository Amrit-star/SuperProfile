import { NextResponse, type NextRequest } from "next/server";

/**
 * The widget is meant to be embedded on arbitrary third-party websites, so
 * its API routes must work cross-origin. `Access-Control-Allow-Origin: *`
 * can't be combined with credentialed requests (our visitor cookie), so we
 * reflect the actual request origin instead — every origin is allowed to
 * carry its own widget session, there's no origin allowlist to maintain per
 * workspace.
 */
export function withCors(req: NextRequest, res: NextResponse) {
  const origin = req.headers.get("origin");
  if (origin) {
    res.headers.set("Access-Control-Allow-Origin", origin);
    res.headers.set("Access-Control-Allow-Credentials", "true");
    res.headers.set("Vary", "Origin");
  }
  return res;
}

export function corsPreflight(req: NextRequest) {
  const res = new NextResponse(null, { status: 204 });
  res.headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.headers.set("Access-Control-Allow-Headers", "Content-Type");
  return withCors(req, res);
}
