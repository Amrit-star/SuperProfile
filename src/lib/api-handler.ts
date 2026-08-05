import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import type { ZodType } from "zod";
import { checkRateLimit } from "./rate-limit";
import { withCors } from "./cors";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type HandlerArgs<TBody, TRouteCtx> = {
  req: NextRequest;
  body: TBody;
  requestId: string;
  routeCtx: TRouteCtx;
};

export function apiHandler<TBody = undefined, TRouteCtx = unknown>(config: {
  schema?: ZodType<TBody>;
  rateLimit?: { limit: number; windowMs: number; key?: (req: NextRequest) => string };
  /** Set for widget-facing endpoints — reflects the request Origin so the
   * embeddable widget works cross-site on arbitrary customer websites. */
  cors?: boolean;
  handler: (args: HandlerArgs<TBody, TRouteCtx>) => Promise<NextResponse> | NextResponse;
}) {
  return async (req: NextRequest, routeCtx: TRouteCtx) => {
    const requestId = randomUUID();
    const finish = (res: NextResponse) => (config.cors ? withCors(req, res) : res);

    try {
      if (config.rateLimit) {
        const rlKey = config.rateLimit.key
          ? config.rateLimit.key(req)
          : (req.headers.get("x-forwarded-for") ?? "unknown");
        const result = checkRateLimit(
          `${req.nextUrl.pathname}:${rlKey}`,
          config.rateLimit.limit,
          config.rateLimit.windowMs,
        );
        if (!result.allowed) {
          return finish(
            NextResponse.json(
              { error: "rate_limited", requestId },
              {
                status: 429,
                headers: { "Retry-After": String(Math.ceil(result.retryAfterMs / 1000)) },
              },
            ),
          );
        }
      }

      let body = undefined as TBody;
      if (config.schema) {
        const raw =
          req.method === "GET" || req.method === "DELETE"
            ? Object.fromEntries(req.nextUrl.searchParams)
            : await req.json().catch(() => ({}));
        const parsed = config.schema.safeParse(raw);
        if (!parsed.success) {
          return finish(
            NextResponse.json(
              { error: "validation_error", details: parsed.error.flatten(), requestId },
              { status: 400 },
            ),
          );
        }
        body = parsed.data;
      }

      return finish(await config.handler({ req, body, requestId, routeCtx }));
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 500;
      const message = err instanceof ApiError ? err.message : "internal_error";
      console.error(
        JSON.stringify({
          level: "error",
          requestId,
          path: req.nextUrl.pathname,
          message,
          stack: err instanceof Error ? err.stack : undefined,
        }),
      );
      return finish(NextResponse.json({ error: message, requestId }, { status }));
    }
  };
}
