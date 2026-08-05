import { z } from "zod";
import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/api-handler";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/kb";
import { requireAdminApi } from "@/lib/workspace";

const schema = z.object({
  name: z.string().min(1).max(80),
});

export const POST = apiHandler({
  schema,
  rateLimit: { limit: 30, windowMs: 60_000 },
  handler: async ({ body }) => {
    const member = await requireAdminApi();

    const baseSlug = slugify(body.name);
    let slug = baseSlug;
    for (
      let i = 1;
      await prisma.kbCategory.findUnique({
        where: { workspaceId_slug: { workspaceId: member.workspaceId, slug } },
      });
      i++
    ) {
      slug = `${baseSlug}-${i}`;
    }

    const count = await prisma.kbCategory.count({ where: { workspaceId: member.workspaceId } });
    const category = await prisma.kbCategory.create({
      data: { workspaceId: member.workspaceId, name: body.name, slug, position: count },
    });

    return NextResponse.json(category);
  },
});
