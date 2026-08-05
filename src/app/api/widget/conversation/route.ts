import { z } from "zod";
import { NextResponse, type NextRequest } from "next/server";
import { ApiError, apiHandler } from "@/lib/api-handler";
import { corsPreflight } from "@/lib/cors";
import { prisma } from "@/lib/prisma";
import { broadcastToConversation } from "@/lib/realtime-server";
import { getOrCreateVisitorId, widgetVisitorCookieOptions, WIDGET_VISITOR_COOKIE } from "@/lib/widget-visitor";

const schema = z.object({
  workspaceId: z.string().min(1),
});

export function OPTIONS(req: NextRequest) {
  return corsPreflight(req);
}

// Called on widget load. Resolves (or mints) the visitor's identity cookie,
// and returns their existing conversation + full message history if one
// exists — this is what makes "user returns and sees previous conversations"
// work. Does NOT create a conversation yet (that happens on first send) so
// a visitor who never sends a message doesn't clutter the inbox.
export const GET = apiHandler({
  schema,
  cors: true,
  rateLimit: { limit: 60, windowMs: 60_000 },
  handler: async ({ req, body }) => {
    const workspace = await prisma.workspace.findUnique({ where: { id: body.workspaceId } });
    if (!workspace) throw new ApiError(404, "workspace_not_found");

    const { visitorId, isNew } = getOrCreateVisitorId(req);

    const contact = await prisma.contact.findUnique({
      where: { workspaceId_anonId: { workspaceId: workspace.id, anonId: visitorId } },
    });

    let conversation = null;
    if (contact) {
      conversation = await prisma.conversation.findFirst({
        where: { workspaceId: workspace.id, contactId: contact.id, channel: "CHAT" },
        orderBy: { createdAt: "desc" },
        include: { messages: { orderBy: { sequence: "asc" } } },
      });

      if (conversation) {
        await prisma.conversation.update({
          where: { id: conversation.id },
          data: { visitorLastReadAt: new Date() },
        });
        await broadcastToConversation(conversation.id, {
          type: "read",
          by: "CONTACT",
          at: new Date().toISOString(),
        });
      }
    }

    const res = NextResponse.json({
      visitorId,
      workspaceName: workspace.name,
      workspaceSlug: workspace.slug,
      conversationId: conversation?.id ?? null,
      messages:
        conversation?.messages.map((m) => ({
          id: m.id,
          body: m.body,
          senderType: m.senderType,
          sequence: Number(m.sequence),
          createdAt: m.createdAt,
        })) ?? [],
    });

    if (isNew) {
      res.cookies.set(WIDGET_VISITOR_COOKIE, visitorId, widgetVisitorCookieOptions());
    }

    return res;
  },
});
