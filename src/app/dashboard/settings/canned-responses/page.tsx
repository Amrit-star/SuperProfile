import { Zap } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireMember } from "@/lib/workspace";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import CannedResponseForm from "./canned-response-form";
import CannedResponseItem from "./canned-response-item";

export default async function CannedResponsesPage() {
  const member = await requireMember();

  const responses = await prisma.cannedResponse.findMany({
    where: { workspaceId: member.workspaceId },
    orderBy: { title: "asc" },
  });

  return (
    <div className="p-6">
      <PageHeader
        title="Canned Responses"
        description="Saved replies agents can insert with one click while replying to a conversation."
      />

      {responses.length > 0 ? (
        <div className="mb-8 max-w-md divide-y divide-border-subtle overflow-hidden rounded-xl border border-border-subtle bg-surface">
          {responses.map((r) => (
            <CannedResponseItem
              key={r.id}
              id={r.id}
              title={r.title}
              body={r.body}
              tags={r.tags}
              canDelete={member.role === "ADMIN"}
            />
          ))}
        </div>
      ) : (
        <div className="mb-8 max-w-md">
          <EmptyState icon={Zap} text="No canned responses yet — add one below." />
        </div>
      )}

      {member.role === "ADMIN" && <CannedResponseForm />}
    </div>
  );
}
