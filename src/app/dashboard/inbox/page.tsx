import Link from "next/link";
import { Inbox as InboxIcon, Mail, MessageCircle } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireMember } from "@/lib/workspace";
import { Avatar } from "@/components/ui/avatar";
import { relativeTime } from "@/lib/format-time";
import {
  contactDisplayName,
  listConversations,
  type InboxAssigneeFilter,
  type InboxChannelFilter,
  type InboxStatusFilter,
} from "@/lib/conversations";
import FilterBar from "./filter-bar";

function asStatus(value: string | undefined): InboxStatusFilter {
  return value === "SNOOZED" || value === "RESOLVED" || value === "ALL" ? value : "OPEN";
}
function asChannel(value: string | undefined): InboxChannelFilter {
  return value === "CHAT" || value === "EMAIL" ? value : "ALL";
}
function asAssignee(value: string | undefined): InboxAssigneeFilter {
  return value ?? "ALL";
}

const STATUS_STYLE: Record<string, string> = {
  OPEN: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  SNOOZED: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  RESOLVED: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
};

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; channel?: string; assignee?: string }>;
}) {
  const member = await requireMember();
  const params = await searchParams;

  const filters = {
    status: asStatus(params.status),
    channel: asChannel(params.channel),
    assignee: asAssignee(params.assignee),
  };

  const [conversations, members] = await Promise.all([
    listConversations(member.workspaceId, filters),
    prisma.workspaceMember.findMany({
      where: { workspaceId: member.workspaceId, status: "ACTIVE" },
      orderBy: { email: "asc" },
    }),
  ]);

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border-subtle bg-surface/80 p-4 backdrop-blur">
        <h1 className="mb-3 text-lg font-semibold tracking-tight text-black dark:text-white">
          Inbox
        </h1>
        <FilterBar filters={filters} members={members} />
      </div>

      <div className="flex-1 overflow-y-auto">
        {conversations.length === 0 && (
          <div className="flex flex-col items-center gap-3 p-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-muted">
              <InboxIcon className="h-5 w-5 text-zinc-400" />
            </div>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              No conversations match this filter.
            </p>
          </div>
        )}

        {conversations.map((c) => {
          const lastMessage = c.messages[0];
          const name = contactDisplayName(c.contact);
          return (
            <Link
              key={c.id}
              href={`/dashboard/inbox/${c.id}`}
              className="flex items-center gap-3 border-b border-border-subtle px-4 py-3.5 transition-colors hover:bg-surface-muted"
            >
              <Avatar name={name} />

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  {c.channel === "CHAT" ? (
                    <MessageCircle className="h-3.5 w-3.5 shrink-0 text-sky-500" />
                  ) : (
                    <Mail className="h-3.5 w-3.5 shrink-0 text-violet-500" />
                  )}
                  <p className="truncate text-sm font-medium text-black dark:text-white">
                    {name}
                  </p>
                </div>
                <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
                  {lastMessage?.body ?? "No messages yet"}
                </p>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <span className="text-xs text-zinc-400">{relativeTime(c.lastMessageAt)}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLE[c.status]}`}
                >
                  {c.status[0] + c.status.slice(1).toLowerCase()}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
