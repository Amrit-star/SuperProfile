import { NextResponse } from "next/server";
import { ApiError, apiHandler } from "@/lib/api-handler";
import { prisma } from "@/lib/prisma";
import { getDomainConfig, isVercelConfigured } from "@/lib/vercel-domains";
import { requireAdminApi } from "@/lib/workspace";

type RouteCtx = { params: Promise<{ id: string }> };

// Polled from the settings page after the admin adds the CNAME at their
// registrar. Not webhook-driven (Vercel can push a webhook on domain events,
// but that's more infra than a manual "check now" button justifies here).
export const POST = apiHandler<undefined, RouteCtx>({
  rateLimit: { limit: 20, windowMs: 60_000 },
  handler: async ({ routeCtx }) => {
    const member = await requireAdminApi();
    const { id } = await routeCtx.params;

    const domain = await prisma.customDomain.findFirst({
      where: { id, workspaceId: member.workspaceId },
    });
    if (!domain) throw new ApiError(404, "domain_not_found");

    if (!isVercelConfigured()) {
      return NextResponse.json({
        verificationStatus: domain.verificationStatus,
        note: "Vercel isn't connected yet (no deployment/API token configured) — this domain is stubbed. Verification will work once deployed.",
      });
    }

    try {
      const config = await getDomainConfig(domain.domain);
      const status = config.misconfigured ? "PENDING" : "VERIFIED";
      const updated = await prisma.customDomain.update({
        where: { id },
        data: { verificationStatus: status },
      });
      return NextResponse.json({ verificationStatus: updated.verificationStatus });
    } catch (err) {
      await prisma.customDomain.update({ where: { id }, data: { verificationStatus: "FAILED" } });
      throw new ApiError(502, err instanceof Error ? err.message : "verification_check_failed");
    }
  },
});
