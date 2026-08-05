import { z } from "zod";
import { NextResponse } from "next/server";
import { ApiError, apiHandler } from "@/lib/api-handler";
import {
  extractCandidateMessageIds,
  extractConversationIdFromSubject,
  getHeader,
  normalizeMessageId,
} from "@/lib/email-threading";
import { prisma } from "@/lib/prisma";
import { broadcastToConversation } from "@/lib/realtime-server";

const schema = z.object({
  From: z.string(),
  FromFull: z.object({ Email: z.string(), Name: z.string().optional() }).optional(),
  OriginalRecipient: z.string().optional(),
  To: z.string().optional(),
  Subject: z.string().optional(),
  TextBody: z.string().optional(),
  StrippedTextReply: z.string().optional(),
  MessageID: z.string().optional(),
  Headers: z.array(z.object({ Name: z.string(), Value: z.string() })).optional(),
});

// Postmark inbound webhook. RawEmailEnabled is off on our server, so Postmark
// hands us already-MIME-parsed JSON — no manual parsing needed. Protected by
// a shared-secret query param since this endpoint has to be public (Postmark
// can't authenticate as one of our users) but shouldn't accept mail from
// anyone who finds the URL.
export const POST = apiHandler({
  schema,
  rateLimit: { limit: 120, windowMs: 60_000 },
  handler: async ({ req, body }) => {
    const secret = req.nextUrl.searchParams.get("secret");
    if (!process.env.EMAIL_INBOUND_WEBHOOK_SECRET || secret !== process.env.EMAIL_INBOUND_WEBHOOK_SECRET) {
      throw new ApiError(401, "invalid_webhook_secret");
    }

    const fromEmail = (body.FromFull?.Email ?? body.From).toLowerCase();
    const fromName = body.FromFull?.Name;
    const bodyText = body.StrippedTextReply || body.TextBody || "";
    const messageIdHeader = getHeader(body.Headers, "Message-ID") ?? body.MessageID;
    const inReplyTo = getHeader(body.Headers, "In-Reply-To");
    const references = getHeader(body.Headers, "References");

    // Signal 1: does this reply's In-Reply-To/References match a Message-ID
    // we generated on a previous send in this thread?
    const candidateIds = extractCandidateMessageIds(inReplyTo, references);
    let conversation = candidateIds.length
      ? await prisma.conversation.findFirst({
          where: { messages: { some: { emailMessageId: { in: candidateIds } } } },
        })
      : null;

    // Signal 3: a [#conversationId] tag surviving in the subject line.
    if (!conversation) {
      const taggedId = extractConversationIdFromSubject(body.Subject);
      if (taggedId) {
        conversation = await prisma.conversation.findUnique({ where: { id: taggedId } });
      }
    }

    // Security: neither signal above proves the sender actually owns this
    // conversation — a Message-ID could (in principle) be replayed, and a
    // [#id] subject tag is not secret (it's stamped on every outbound reply
    // a real customer receives, and conversation ids leak via dashboard
    // URLs). Without this check, anyone who can get mail relayed through our
    // inbound webhook could inject a fabricated "customer" message into an
    // arbitrary conversation belonging to a *different* workspace/contact.
    // Require the inbound sender's address to match the conversation's own
    // contact before accepting the match; otherwise treat it as unmatched
    // and fall through to starting a new thread for this sender instead.
    if (conversation) {
      const owningContact = await prisma.contact.findUnique({
        where: { id: conversation.contactId },
      });
      if (owningContact?.email?.toLowerCase() !== fromEmail) {
        console.warn(
          JSON.stringify({
            level: "warn",
            message: "inbound_email_sender_mismatch_rejected",
            conversationId: conversation.id,
            fromEmail,
          }),
        );
        conversation = null;
      }
    }

    if (!conversation) {
      // Brand new thread — figure out which workspace owns this inbound
      // address (OriginalRecipient survives Postmark's hash routing; `To` is
      // the fallback for providers that don't set it).
      const recipient = (body.OriginalRecipient ?? body.To ?? "").toLowerCase();
      const workspace = await prisma.workspace.findFirst({
        where: { inboundAddress: { equals: recipient, mode: "insensitive" } },
      });
      if (!workspace) {
        // Ack with 200 regardless — returning an error here just makes
        // Postmark retry a message we'll never be able to route anyway.
        console.warn(JSON.stringify({ level: "warn", message: "inbound_email_unrouted", recipient }));
        return NextResponse.json({ status: "ignored", reason: "no_matching_workspace" });
      }

      const contact = await prisma.contact.upsert({
        where: { workspaceId_anonId: { workspaceId: workspace.id, anonId: `email:${fromEmail}` } },
        update: { lastSeenAt: new Date(), email: fromEmail, name: fromName },
        create: {
          workspaceId: workspace.id,
          anonId: `email:${fromEmail}`,
          email: fromEmail,
          name: fromName,
        },
      });

      conversation = await prisma.conversation.create({
        data: {
          workspaceId: workspace.id,
          channel: "EMAIL",
          subject: body.Subject,
          contactId: contact.id,
        },
      });
    }

    const message = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderType: "CONTACT",
        body: bodyText,
        emailMessageId: messageIdHeader ? normalizeMessageId(messageIdHeader) : undefined,
        emailInReplyTo: inReplyTo,
      },
    });

    await prisma.conversation.update({
      where: { id: conversation.id },
      data: {
        lastMessageAt: new Date(),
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

    return NextResponse.json({ status: "ok", conversationId: conversation.id });
  },
});
