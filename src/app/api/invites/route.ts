import { randomUUID } from "node:crypto";
import { z } from "zod";
import { NextResponse } from "next/server";
import { ApiError, apiHandler } from "@/lib/api-handler";
import { prisma } from "@/lib/prisma";
import { sendTransactionalEmail } from "@/lib/mail";
import { requireAdminApi } from "@/lib/workspace";

const schema = z.object({
  email: z.string().email(),
  role: z.enum(["ADMIN", "AGENT"]).default("AGENT"),
});

export const POST = apiHandler({
  schema,
  rateLimit: { limit: 20, windowMs: 60_000 },
  handler: async ({ body }) => {
    const member = await requireAdminApi();

    const existing = await prisma.workspaceMember.findUnique({
      where: { workspaceId_email: { workspaceId: member.workspaceId, email: body.email } },
    });
    if (existing) throw new ApiError(409, "already_invited_or_member");

    const inviteToken = randomUUID();
    const invite = await prisma.workspaceMember.create({
      data: {
        workspaceId: member.workspaceId,
        email: body.email,
        role: body.role,
        status: "INVITED",
        inviteToken,
      },
    });

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const inviteUrl = `${appUrl}/invite/${inviteToken}`;

    const { sent } = await sendTransactionalEmail({
      to: body.email,
      subject: `You've been invited to join ${member.workspace.name} on Helpdesk`,
      html: `<p>You've been invited to join <strong>${member.workspace.name}</strong> as a${
        body.role === "ADMIN" ? "n" : ""
      } ${body.role.toLowerCase()}.</p><p><a href="${inviteUrl}">Accept invite</a></p>`,
    });

    return NextResponse.json({ inviteId: invite.id, inviteUrl, emailSent: sent });
  },
});
