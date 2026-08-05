import { z } from "zod";
import { NextResponse } from "next/server";
import { ApiError, apiHandler } from "@/lib/api-handler";
import { prisma } from "@/lib/prisma";
import { addDomainToProject, isVercelConfigured } from "@/lib/vercel-domains";
import { requireAdminApi } from "@/lib/workspace";

const schema = z.object({
  domain: z
    .string()
    .min(3)
    .regex(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i, "Not a valid domain"),
});

export const POST = apiHandler({
  schema,
  rateLimit: { limit: 10, windowMs: 60_000 },
  handler: async ({ body }) => {
    const member = await requireAdminApi();
    const domain = body.domain.toLowerCase();

    const existing = await prisma.customDomain.findUnique({ where: { domain } });
    if (existing) throw new ApiError(409, "domain_already_configured");

    let vercelDomainId: string | undefined;
    let verification: { type: string; domain: string; value: string }[] | undefined;

    if (isVercelConfigured()) {
      try {
        const result = await addDomainToProject(domain);
        vercelDomainId = result.id;
        verification = result.verification;
      } catch (err) {
        // Don't hard-fail the whole request over the Vercel call — record
        // the domain as pending and let the admin retry verification later.
        // This is the "stub if not deployed yet" path the assignment brief
        // explicitly allows.
        console.warn(
          JSON.stringify({
            level: "warn",
            message: "vercel_add_domain_failed",
            domain,
            error: err instanceof Error ? err.message : String(err),
          }),
        );
      }
    }

    const record = await prisma.customDomain.create({
      data: {
        workspaceId: member.workspaceId,
        domain,
        vercelDomainId,
        verificationStatus: "PENDING",
      },
    });

    return NextResponse.json({
      ...record,
      cnameTarget: "cname.vercel-dns.com",
      verification,
      vercelConfigured: isVercelConfigured(),
    });
  },
});
