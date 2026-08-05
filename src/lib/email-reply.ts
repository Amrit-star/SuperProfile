import { getPostmarkClient } from "./postmark";
import { prisma } from "./prisma";
import { normalizeMessageId, subjectWithTag } from "./email-threading";
import type { Conversation, Message } from "@/generated/prisma/client";

/**
 * Sends an agent's reply out as a real email for an EMAIL-channel
 * conversation. Mirrors sendTransactionalEmail's graceful-degradation
 * pattern: if Postmark isn't ready to send yet (no verified sender), this
 * logs and returns `sent: false` rather than throwing — the reply still
 * gets recorded in our own thread either way, so the agent isn't blocked,
 * they just won't have actually reached the customer until EMAIL_FROM is a
 * verified sender.
 */
export async function sendConversationReply(conversation: Conversation, message: Message) {
  const client = getPostmarkClient();
  const from = process.env.EMAIL_FROM;

  const contact = await prisma.contact.findUnique({ where: { id: conversation.contactId } });
  if (!contact?.email) {
    return { sent: false, reason: "contact_has_no_email" as const };
  }

  if (!client || !from) {
    console.warn(
      JSON.stringify({ level: "warn", message: "outbound_email_not_sent_sender_unconfigured" }),
    );
    return { sent: false, reason: "sender_not_configured" as const };
  }

  const lastInbound = await prisma.message.findFirst({
    where: { conversationId: conversation.id, senderType: "CONTACT", emailMessageId: { not: null } },
    orderBy: { sequence: "desc" },
  });

  const baseSubject = conversation.subject ? `Re: ${conversation.subject}` : "Re: your message";
  const subject = subjectWithTag(baseSubject, conversation.id);

  try {
    const result = await client.sendEmail({
      From: from,
      To: contact.email,
      Subject: subject,
      TextBody: message.body,
      MessageStream: "outbound",
      ...(lastInbound?.emailMessageId && {
        Headers: [
          { Name: "In-Reply-To", Value: `<${lastInbound.emailMessageId}>` },
          { Name: "References", Value: `<${lastInbound.emailMessageId}>` },
        ],
      }),
    });

    if (result.MessageID) {
      await prisma.message.update({
        where: { id: message.id },
        data: { emailMessageId: normalizeMessageId(result.MessageID) },
      });
    }

    return { sent: true as const };
  } catch (err) {
    console.error(
      JSON.stringify({
        level: "error",
        message: "outbound_email_send_failed",
        error: err instanceof Error ? err.message : String(err),
      }),
    );
    return { sent: false, reason: "send_failed" as const };
  }
}
