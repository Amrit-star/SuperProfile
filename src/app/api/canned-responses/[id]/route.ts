import { ApiError, apiHandler } from "@/lib/api-handler";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/workspace";

type RouteCtx = { params: Promise<{ id: string }> };

export const DELETE = apiHandler<undefined, RouteCtx>({
  rateLimit: { limit: 30, windowMs: 60_000 },
  handler: async ({ routeCtx }) => {
    const member = await requireAdminApi();
    const { id } = await routeCtx.params;

    const existing = await prisma.cannedResponse.findFirst({
      where: { id, workspaceId: member.workspaceId },
    });
    if (!existing) throw new ApiError(404, "canned_response_not_found");

    await prisma.cannedResponse.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  },
});
