import { z } from "zod";
import { NextResponse } from "next/server";
import { ApiError, apiHandler } from "@/lib/api-handler";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  token: z.string().min(1),
});

// Called after the invited user has created/confirmed their Supabase Auth
// account client-side (so a session cookie already exists). Links that auth
// user to the pending WorkspaceMember row the invite token points at.
export const POST = apiHandler({
  schema,
  rateLimit: { limit: 20, windowMs: 60_000 },
  handler: async ({ body }) => {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const claims = data?.claims;
    if (!claims?.sub) throw new ApiError(401, "unauthenticated");

    const invite = await prisma.workspaceMember.findUnique({
      where: { inviteToken: body.token },
    });
    if (!invite || invite.status !== "INVITED") {
      throw new ApiError(404, "invite_not_found_or_already_used");
    }

    const email = (claims.email as string | undefined)?.toLowerCase();
    if (email !== invite.email.toLowerCase()) {
      throw new ApiError(403, "invite_email_mismatch");
    }

    const member = await prisma.workspaceMember.update({
      where: { id: invite.id },
      data: { userId: claims.sub as string, status: "ACTIVE", inviteToken: null },
    });

    return NextResponse.json({ workspaceId: member.workspaceId });
  },
});
