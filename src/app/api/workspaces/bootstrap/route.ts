import { z } from "zod";
import { NextResponse } from "next/server";
import { ApiError, apiHandler } from "@/lib/api-handler";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/workspace";

const schema = z.object({
  workspaceName: z.string().min(2).max(60),
});

// Called right after a fresh Supabase Auth signUp (client-side) has already
// set the session cookie. Creates the user's first Workspace + makes them
// ADMIN. One workspace per signup — joining an existing workspace happens
// only through an invite link (see /api/invites/accept).
export const POST = apiHandler({
  schema,
  rateLimit: { limit: 10, windowMs: 60_000 },
  handler: async ({ body }) => {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const claims = data?.claims;
    if (!claims?.sub) throw new ApiError(401, "unauthenticated");

    const existing = await prisma.workspaceMember.findFirst({
      where: { userId: claims.sub as string, status: "ACTIVE" },
    });
    if (existing) throw new ApiError(409, "user_already_has_workspace");

    const baseSlug = slugify(body.workspaceName);
    let slug = baseSlug;
    for (let i = 1; await prisma.workspace.findUnique({ where: { slug } }); i++) {
      slug = `${baseSlug}-${i}`;
    }

    const email = (claims.email as string | undefined) ?? "";

    const workspace = await prisma.workspace.create({
      data: {
        name: body.workspaceName,
        slug,
        members: {
          create: {
            userId: claims.sub as string,
            email,
            role: "ADMIN",
            status: "ACTIVE",
          },
        },
      },
    });

    return NextResponse.json({ workspaceId: workspace.id, slug: workspace.slug });
  },
});
