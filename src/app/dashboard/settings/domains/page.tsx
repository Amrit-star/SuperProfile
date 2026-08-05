import { Globe } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireMember } from "@/lib/workspace";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import DomainForm from "./domain-form";
import DomainRow from "./domain-row";

export default async function DomainsSettingsPage() {
  const member = await requireMember();

  const domains = await prisma.customDomain.findMany({
    where: { workspaceId: member.workspaceId },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="p-6">
      <PageHeader
        title="Custom Domains"
        description="Connect your own domain (e.g. help.yourcompany.com) to serve your public Knowledge Base."
      />

      {domains.length > 0 ? (
        <div className="mb-6 max-w-md divide-y divide-border-subtle overflow-hidden rounded-xl border border-border-subtle bg-surface">
          {domains.map((d) => (
            <DomainRow key={d.id} id={d.id} domain={d.domain} verificationStatus={d.verificationStatus} />
          ))}
        </div>
      ) : (
        <div className="mb-6 max-w-md">
          <EmptyState icon={Globe} text="No custom domains connected yet." />
        </div>
      )}

      {member.role === "ADMIN" && <DomainForm />}
    </div>
  );
}
