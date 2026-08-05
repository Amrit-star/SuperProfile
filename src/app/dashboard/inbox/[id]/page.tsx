import { notFound } from "next/navigation";
import { Check, Mail, MessageCircle } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { broadcastToConversation } from "@/lib/realtime-server";
import { requireMember } from "@/lib/workspace";
import { contactDisplayName } from "@/lib/conversations";
import { Avatar } from "@/components/ui/avatar";
import { relativeTime } from "@/lib/format-time";
import ConversationActions from "./conversation-actions";
import ConversationSummary from "./conversation-summary";
import ReplyForm from "./reply-form";
import RealtimeConversation from "./realtime-conversation";

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const member = await requireMember();
  const { id } = await params;

  const conversation = await prisma.conversation.findFirst({
    where: { id, workspaceId: member.workspaceId },
    include: {
      contact: true,
      assignee: true,
      messages: { orderBy: { sequence: "asc" } },
    },
  });
  if (!conversation) notFound();

  // Read receipt: mark as seen by this agent.
  await prisma.conversation.update({
    where: { id },
    data: { agentLastReadAt: new Date() },
  });
  await broadcastToConversation(id, {
    type: "read",
    by: "AGENT",
    at: new Date().toISOString(),
  });

  const members = await prisma.workspaceMember.findMany({
    where: { workspaceId: member.workspaceId, status: "ACTIVE" },
    orderBy: { email: "asc" },
  });

  const lastAgentMessage = [...conversation.messages].reverse().find((m) => m.senderType === "AGENT");
  const seenByVisitor =
    lastAgentMessage &&
    conversation.visitorLastReadAt &&
    conversation.visitorLastReadAt >= lastAgentMessage.createdAt;

  const humanMessageCount = conversation.messages.filter(
    (m) => m.senderType === "AGENT" || m.senderType === "CONTACT",
  ).length;
  const hasNewMessages = humanMessageCount > conversation.aiSummarySourceCount;
  const name = contactDisplayName(conversation.contact);

  return (
    <div className="flex h-full flex-col">
      <RealtimeConversation conversationId={conversation.id} />

      <div className="flex items-center justify-between border-b border-border-subtle bg-surface/80 p-4 backdrop-blur">
        <div className="flex items-center gap-3">
          <Avatar name={name} />
          <div>
            <p className="text-sm font-semibold text-black dark:text-white">{name}</p>
            <p className="flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400">
              {conversation.channel === "CHAT" ? (
                <MessageCircle className="h-3 w-3 text-sky-500" />
              ) : (
                <Mail className="h-3 w-3 text-violet-500" />
              )}
              {conversation.channel === "CHAT" ? "Live chat" : "Email"}
            </p>
          </div>
        </div>
        <ConversationActions
          conversationId={conversation.id}
          status={conversation.status}
          assigneeId={conversation.assigneeId}
          members={members.map((m) => ({ id: m.id, email: m.email }))}
        />
      </div>

      <ConversationSummary
        conversationId={conversation.id}
        initialSummary={conversation.aiSummary}
        initialUpdatedAt={conversation.aiSummaryUpdatedAt?.toISOString() ?? null}
        hasNewMessages={hasNewMessages}
      />

      <div className="flex-1 space-y-1 overflow-y-auto p-4">
        {conversation.messages.map((m, i) => {
          const prev = conversation.messages[i - 1];
          const grouped = prev && prev.senderType === m.senderType;
          const isAgent = m.senderType === "AGENT";
          const isSystem = m.senderType === "SYSTEM";

          if (isSystem) {
            return (
              <p key={m.id} className="py-2 text-center text-xs text-zinc-400 dark:text-zinc-500">
                {m.body}
              </p>
            );
          }

          return (
            <div
              key={m.id}
              className={`flex items-end gap-2 ${isAgent ? "justify-end" : "justify-start"} ${grouped ? "mt-1" : "mt-4"}`}
            >
              {!isAgent && (
                <div className={grouped ? "w-7 shrink-0" : ""}>
                  {!grouped && <Avatar name={name} size="sm" />}
                </div>
              )}
              <div
                className={`group max-w-md rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-sm ${
                  isAgent
                    ? "rounded-br-md bg-accent text-accent-foreground"
                    : "rounded-bl-md bg-surface text-black dark:text-white"
                }`}
              >
                {m.body}
                <span
                  className={`ml-2 hidden text-[10px] opacity-60 group-hover:inline ${isAgent ? "" : ""}`}
                >
                  {relativeTime(m.createdAt)}
                </span>
              </div>
            </div>
          );
        })}

        {conversation.messages.length === 0 && (
          <p className="p-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
            No messages yet.
          </p>
        )}

        {seenByVisitor && (
          <p className="flex items-center justify-end gap-1 pt-1 text-xs text-zinc-400 dark:text-zinc-500">
            <Check className="h-3 w-3" /> Seen
          </p>
        )}
      </div>

      <ReplyForm conversationId={conversation.id} />
    </div>
  );
}
