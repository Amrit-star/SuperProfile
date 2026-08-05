import { prisma } from "@/lib/prisma";
import { requireMember } from "@/lib/workspace";
import { PageHeader } from "@/components/ui/page-header";
import { Avatar } from "@/components/ui/avatar";
import InviteForm from "./invite-form";

export default async function TeamSettingsPage() {
  const member = await requireMember();

  const members = await prisma.workspaceMember.findMany({
    where: { workspaceId: member.workspaceId },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="p-6">
      <PageHeader title="Team" description="Who has access to this workspace." />

      <div className="max-w-2xl overflow-hidden rounded-xl border border-border-subtle bg-surface">
        {members.map((m) => (
          <div
            key={m.id}
            className="flex items-center gap-3 border-b border-border-subtle px-4 py-3 last:border-0"
          >
            <Avatar name={m.email} size="sm" />
            <span className="flex-1 truncate text-sm text-black dark:text-white">{m.email}</span>
            <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
              {m.role}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                m.status === "ACTIVE"
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
              }`}
            >
              {m.status}
            </span>
          </div>
        ))}
      </div>

      {member.role === "ADMIN" && (
        <div className="mt-8 max-w-sm">
          <h2 className="mb-3 text-sm font-semibold text-black dark:text-white">
            Invite a team member
          </h2>
          <InviteForm />
        </div>
      )}
    </div>
  );
}
