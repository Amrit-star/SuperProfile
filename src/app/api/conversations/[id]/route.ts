import { z } from "zod";
import { NextResponse } from "next/server";
import { ApiError, apiHandler } from "@/lib/api-handler";
import { prisma } from "@/lib/prisma";
import { requireActiveMemberApi } from "@/lib/workspace";

const schema = z.object({
  status: z.enum(["OPEN", "SNOOZED", "RESOLVED"]).optional(),
  assigneeId: z.string().nullable().optional(),
  snoozedUntil: z.string().datetime().optional(),
});

type RouteCtx = { params: Promise<{ id: string }> };

export const PATCH = apiHandler<z.infer<typeof schema>, RouteCtx>({
  schema,
  rateLimit: { limit: 60, windowMs: 60_000 },
  handler: async ({ body, routeCtx }) => {
    const member = await requireActiveMemberApi();
    const { id } = await routeCtx.params;

    const conversation = await prisma.conversation.findFirst({
      where: { id, workspaceId: member.workspaceId },
    });
    if (!conversation) throw new ApiError(404, "conversation_not_found");

    if (body.assigneeId) {
      const assignee = await prisma.workspaceMember.findFirst({
        where: { id: body.assigneeId, workspaceId: member.workspaceId },
      });
      if (!assignee) throw new ApiError(400, "invalid_assignee");
    }

    const updated = await prisma.conversation.update({
      where: { id },
      data: {
        ...(body.status && { status: body.status }),
        ...(body.assigneeId !== undefined && { assigneeId: body.assigneeId }),
        ...(body.snoozedUntil && { snoozedUntil: new Date(body.snoozedUntil) }),
        ...(body.status === "OPEN" && { snoozedUntil: null }),
      },
    });

    return NextResponse.json({
      id: updated.id,
      status: updated.status,
      assigneeId: updated.assigneeId,
      snoozedUntil: updated.snoozedUntil,
    });
  },
});
