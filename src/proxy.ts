import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

// Next.js 16 renamed middleware.ts -> proxy.ts (Node.js-only runtime, no edge
// support). This runs on every matched request to keep the Supabase auth
// session refreshed, gate the dashboard behind auth, and rewrite verified
// custom domains to the owning workspace's public Knowledge Base.
const PUBLIC_PREFIXES = ["/widget", "/demo", "/api/widget", "/api/health", "/kb", "/api/kb/search", "/api/email/inbound"];

function ownAppHostname() {
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").hostname;
  } catch {
    return "localhost";
  }
}

/**
 * A request whose Host header doesn't match our own app domain (or Vercel's
 * own *.vercel.app preview hostnames) is a candidate for a customer's custom
 * domain — look it up and rewrite to /kb/{workspaceSlug}/* internally. Unknown
 * hosts (typo, unverified, someone else's DNS pointed here) fall through and
 * 404 naturally rather than being silently treated as our own app.
 */
async function tryCustomDomainRewrite(request: NextRequest, host: string) {
  const domain = await prisma.customDomain.findFirst({
    where: { domain: host, verificationStatus: "VERIFIED" },
    include: { workspace: true },
  });
  if (!domain) return null;

  const url = request.nextUrl.clone();
  const suffix = url.pathname === "/" ? "" : url.pathname;
  url.pathname = `/kb/${domain.workspace.slug}${suffix}`;
  return NextResponse.rewrite(url);
}

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const host = request.headers.get("host")?.split(":")[0] ?? "";

  if (host && host !== ownAppHostname() && host !== "localhost" && !host.endsWith(".vercel.app")) {
    const rewritten = await tryCustomDomainRewrite(request, host);
    if (rewritten) return rewritten;
  }

  // The embeddable widget and its APIs are hit from arbitrary third-party
  // websites and never carry a Supabase session (visitors are anonymous,
  // cookie-identified — see src/lib/widget-visitor.ts) — skip the auth
  // round-trip entirely rather than paying its latency on every widget call.
  if (PUBLIC_PREFIXES.some((prefix) => path.startsWith(prefix))) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const isAuthed = Boolean(data?.claims);

  const isAuthRoute = path.startsWith("/login") || path.startsWith("/signup");
  const isProtectedRoute = path.startsWith("/dashboard");

  if (!isAuthed && isProtectedRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (isAuthed && (isAuthRoute || path === "/")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  if (isAuthRoute || isProtectedRoute) {
    // These must never be served stale from a CDN/reverse-proxy cache — a
    // cached Set-Cookie response would leak one user's session to another.
    response.headers.set("Cache-Control", "private, no-cache, no-store, must-revalidate");
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all paths except static assets and image optimization files.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
