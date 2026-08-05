import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import AuthShell from "@/components/auth-shell";
import InviteAcceptForm from "./invite-accept-form";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const invite = await prisma.workspaceMember.findUnique({
    where: { inviteToken: token },
    include: { workspace: true },
  });

  if (!invite || invite.status !== "INVITED") notFound();

  return (
    <AuthShell
      title={`Join ${invite.workspace.name}`}
      subtitle={`You've been invited as ${invite.role === "ADMIN" ? "an" : "a"} ${invite.role.toLowerCase()}.`}
    >
      <InviteAcceptForm
        token={token}
        email={invite.email}
        workspaceName={invite.workspace.name}
        role={invite.role}
      />
    </AuthShell>
  );
}
