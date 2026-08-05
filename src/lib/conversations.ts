import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "./prisma";

export type InboxStatusFilter = "OPEN" | "SNOOZED" | "RESOLVED" | "ALL";
export type InboxChannelFilter = "CHAT" | "EMAIL" | "ALL";
export type InboxAssigneeFilter = "ALL" | "UNASSIGNED" | string; // or a WorkspaceMember.id

/** Snoozed conversations don't get flipped back to OPEN by a background job —
 * there's no cron here — so we opportunistically correct any past-due ones
 * right before every list query. Cheap, and correct enough for this scale. */
async function reopenDueSnoozes(workspaceId: string) {
  await prisma.conversation.updateMany({
    where: { workspaceId, status: "SNOOZED", snoozedUntil: { lte: new Date() } },
    data: { status: "OPEN", snoozedUntil: null },
  });
}

export async function listConversations(
  workspaceId: string,
  filters: {
    status: InboxStatusFilter;
    channel: InboxChannelFilter;
    assignee: InboxAssigneeFilter;
  },
) {
  await reopenDueSnoozes(workspaceId);

  const where: Prisma.ConversationWhereInput = { workspaceId };

  if (filters.status !== "ALL") where.status = filters.status;
  if (filters.channel !== "ALL") where.channel = filters.channel;
  if (filters.assignee === "UNASSIGNED") where.assigneeId = null;
  else if (filters.assignee !== "ALL") where.assigneeId = filters.assignee;

  return prisma.conversation.findMany({
    where,
    include: {
      contact: true,
      assignee: true,
      messages: { orderBy: { sequence: "desc" }, take: 1 },
    },
    orderBy: { lastMessageAt: "desc" },
  });
}

export function contactDisplayName(contact: { name: string | null; email: string | null; anonId: string }) {
  return contact.name ?? contact.email ?? `Visitor ${contact.anonId.slice(0, 8)}`;
}
