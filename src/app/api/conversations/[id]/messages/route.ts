import { z } from "zod";
import { NextResponse } from "next/server";
import { ApiError, apiHandler } from "@/lib/api-handler";
import { sendConversationReply } from "@/lib/email-reply";
import { prisma } from "@/lib/prisma";
import { broadcastToConversation } from "@/lib/realtime-server";
import { requireActiveMemberApi } from "@/lib/workspace";

const schema = z.object({
  body: z.string().min(1).max(10_000),
});

type RouteCtx = { params: Promise<{ id: string }> };

// Agent reply from the dashboard. Broadcasts over Realtime for chat
// conversations (the widget + any other agent viewing the same thread pick
// it up live). For email-channel conversations, also actually sends it out
// as an email (degrades gracefully to "recorded but not delivered" if the
// sender domain isn't verified yet — see sendConversationReply).
export const POST = apiHandler<z.infer<typeof schema>, RouteCtx>({
  schema,
  rateLimit: { limit: 60, windowMs: 60_000 },
  handler: async ({ body, routeCtx }) => {
    const member = await requireActiveMemberApi();
    const { id } = await routeCtx.params;

    const conversation = await prisma.conversation.findFirst({
      where: { id, workspaceId: member.workspaceId },
    });
    if (!conversation) throw new ApiError(404, "conversation_not_found");

    const message = await prisma.message.create({
      data: {
        conversationId: id,
        senderType: "AGENT",
        senderId: member.id,
        body: body.body,
      },
    });

    await prisma.conversation.update({
      where: { id },
      data: { lastMessageAt: new Date(), agentLastReadAt: new Date() },
    });

    await broadcastToConversation(id, {
      type: "message",
      message: {
        id: message.id,
        body: message.body,
        senderType: message.senderType,
        sequence: Number(message.sequence),
        createdAt: message.createdAt.toISOString(),
      },
    });

    let emailResult: { sent: boolean; reason?: string } | undefined;
    if (conversation.channel === "EMAIL") {
      emailResult = await sendConversationReply(conversation, message);
    }

    return NextResponse.json({
      id: message.id,
      body: message.body,
      senderType: message.senderType,
      createdAt: message.createdAt,
      email: emailResult,
    });
  },
});
