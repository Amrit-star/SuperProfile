import { NextResponse } from "next/server";
import { ApiError, apiHandler } from "@/lib/api-handler";
import { prisma } from "@/lib/prisma";
import { summarizeConversation } from "@/lib/summarize";
import { requireActiveMemberApi } from "@/lib/workspace";

type RouteCtx = { params: Promise<{ id: string }> };

export const POST = apiHandler<undefined, RouteCtx>({
  // Summarization triggers on every conversation-page view (see
  // ConversationSummary client component) — rate limit generously per
  // conversation rather than globally, so an active thread doesn't get
  // starved by other agents' unrelated activity.
  rateLimit: { limit: 20, windowMs: 60_000, key: (req) => req.nextUrl.pathname },
  handler: async ({ routeCtx }) => {
    const member = await requireActiveMemberApi();
    const { id } = await routeCtx.params;

    const conversation = await prisma.conversation.findFirst({
      where: { id, workspaceId: member.workspaceId },
    });
    if (!conversation) throw new ApiError(404, "conversation_not_found");

    const result = await summarizeConversation(id);

    if (result.status === "updated") {
      return NextResponse.json({ status: result.status, summary: result.summary });
    }

    const fresh = await prisma.conversation.findUniqueOrThrow({ where: { id } });
    return NextResponse.json({
      status: result.status,
      summary: fresh.aiSummary,
      updatedAt: fresh.aiSummaryUpdatedAt,
      ...(result.status === "failed" && { reason: result.reason }),
    });
  },
});
