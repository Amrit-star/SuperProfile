import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

export const WIDGET_VISITOR_COOKIE = "wv_id";

/**
 * Reads the visitor id from the request cookie, or mints a new one.
 *
 * Cookie attributes are environment-aware: genuine third-party embedding (the
 * widget iframe running on an arbitrary customer website) is cross-site, so
 * the cookie needs `SameSite=None; Secure` there — which requires HTTPS
 * (production/Vercel). Locally there's no HTTPS, so we fall back to `Lax`,
 * which still works for same-origin testing (our own `/demo` page and
 * directly visiting `/widget`). Documented limitation: a widget embedded on
 * a *different* site than ours, tested over plain http, won't persist
 * identity — not a concern for the deployed build.
 */
export function getOrCreateVisitorId(req: NextRequest): { visitorId: string; isNew: boolean } {
  const existing = req.cookies.get(WIDGET_VISITOR_COOKIE)?.value;
  if (existing) return { visitorId: existing, isNew: false };
  return { visitorId: randomUUID(), isNew: true };
}

export function widgetVisitorCookieOptions() {
  const isProd = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: (isProd ? "none" : "lax") as "none" | "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365, // 1 year — this is what makes chat history "return and see previous conversations" work
  };
}
