import { z } from "zod";
import { NextResponse, type NextRequest } from "next/server";
import { ApiError, apiHandler } from "@/lib/api-handler";
import { corsPreflight } from "@/lib/cors";
import { prisma } from "@/lib/prisma";
import { broadcastToConversation } from "@/lib/realtime-server";
import { getOrCreateVisitorId, widgetVisitorCookieOptions, WIDGET_VISITOR_COOKIE } from "@/lib/widget-visitor";

export function OPTIONS(req: NextRequest) {
  return corsPreflight(req);
}

const postSchema = z.object({
  workspaceId: z.string().min(1),
  body: z.string().min(1).max(10_000),
});

// Visitor sends a message. Finds-or-creates both the Contact and the CHAT
// Conversation lazily (a conversation only exists once someone actually
// says something), inserts the message (Postgres assigns the authoritative
// `sequence`), then broadcasts the persisted row — write-then-broadcast, so
// Realtime is a signal, never the thing that could be "missed" and lost.
export const POST = apiHandler({
  schema: postSchema,
  cors: true,
  rateLimit: { limit: 30, windowMs: 60_000 },
  handler: async ({ req, body }) => {
    const workspace = await prisma.workspace.findUnique({ where: { id: body.workspaceId } });
    if (!workspace) throw new ApiError(404, "workspace_not_found");

    const { visitorId, isNew } = getOrCreateVisitorId(req);

    const contact = await prisma.contact.upsert({
      where: { workspaceId_anonId: { workspaceId: workspace.id, anonId: visitorId } },
      update: { lastSeenAt: new Date() },
      create: { workspaceId: workspace.id, anonId: visitorId },
    });

    let conversation = await prisma.conversation.findFirst({
      where: { workspaceId: workspace.id, contactId: contact.id, channel: "CHAT" },
      orderBy: { createdAt: "desc" },
    });
    if (!conversation || conversation.status === "RESOLVED") {
      conversation = await prisma.conversation.create({
        data: { workspaceId: workspace.id, contactId: contact.id, channel: "CHAT" },
      });
    }

    const message = await prisma.message.create({
      data: { conversationId: conversation.id, senderType: "CONTACT", body: body.body },
    });

    await prisma.conversation.update({
      where: { id: conversation.id },
      data: {
        lastMessageAt: new Date(),
        visitorLastReadAt: new Date(),
        status: conversation.status === "RESOLVED" ? "OPEN" : conversation.status,
      },
    });

    await broadcastToConversation(conversation.id, {
      type: "message",
      message: {
        id: message.id,
        body: message.body,
        senderType: message.senderType,
        sequence: Number(message.sequence),
        createdAt: message.createdAt.toISOString(),
      },
    });

    const res = NextResponse.json({
      conversationId: conversation.id,
      message: {
        id: message.id,
        body: message.body,
        senderType: message.senderType,
        sequence: Number(message.sequence),
        createdAt: message.createdAt,
      },
    });

    if (isNew) {
      res.cookies.set(WIDGET_VISITOR_COOKIE, visitorId, widgetVisitorCookieOptions());
    }

    return res;
  },
});

const getSchema = z.object({
  workspaceId: z.string().min(1),
  conversationId: z.string().min(1),
  sinceSequence: z.coerce.number().int().min(0).default(0),
});

// Reconnect-resync: after a dropped Realtime connection, the widget calls
// this with the highest sequence it's already rendered to backfill exactly
// what it missed — Realtime itself does not redeliver missed broadcasts.
export const GET = apiHandler({
  schema: getSchema,
  cors: true,
  rateLimit: { limit: 60, windowMs: 60_000 },
  handler: async ({ req, body }) => {
    const { visitorId } = getOrCreateVisitorId(req);
    const contact = await prisma.contact.findUnique({
      where: { workspaceId_anonId: { workspaceId: body.workspaceId, anonId: visitorId } },
    });
    if (!contact) return NextResponse.json({ messages: [] });

    const conversation = await prisma.conversation.findFirst({
      where: { id: body.conversationId, workspaceId: body.workspaceId, contactId: contact.id },
    });
    if (!conversation) throw new ApiError(404, "conversation_not_found");

    const messages = await prisma.message.findMany({
      where: { conversationId: conversation.id, sequence: { gt: BigInt(body.sinceSequence) } },
      orderBy: { sequence: "asc" },
    });

    return NextResponse.json({
      messages: messages.map((m) => ({
        id: m.id,
        body: m.body,
        senderType: m.senderType,
        sequence: Number(m.sequence),
        createdAt: m.createdAt,
      })),
    });
  },
});
