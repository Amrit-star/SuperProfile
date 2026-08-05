import { NextResponse } from "next/server";
import { ApiError, apiHandler } from "@/lib/api-handler";
import { prisma } from "@/lib/prisma";
import { isVercelConfigured, removeDomainFromProject } from "@/lib/vercel-domains";
import { requireAdminApi } from "@/lib/workspace";

type RouteCtx = { params: Promise<{ id: string }> };

export const DELETE = apiHandler<undefined, RouteCtx>({
  rateLimit: { limit: 20, windowMs: 60_000 },
  handler: async ({ routeCtx }) => {
    const member = await requireAdminApi();
    const { id } = await routeCtx.params;

    const domain = await prisma.customDomain.findFirst({
      where: { id, workspaceId: member.workspaceId },
    });
    if (!domain) throw new ApiError(404, "domain_not_found");

    if (isVercelConfigured()) {
      try {
        await removeDomainFromProject(domain.domain);
      } catch (err) {
        console.warn(
          JSON.stringify({
            level: "warn",
            message: "vercel_remove_domain_failed",
            domain: domain.domain,
            error: err instanceof Error ? err.message : String(err),
          }),
        );
      }
    }

    await prisma.customDomain.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  },
});
