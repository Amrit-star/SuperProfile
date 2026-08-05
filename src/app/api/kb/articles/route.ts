import { z } from "zod";
import { NextResponse } from "next/server";
import { ApiError, apiHandler } from "@/lib/api-handler";
import { htmlToText, slugify } from "@/lib/kb";
import { prisma } from "@/lib/prisma";
import { sanitizeHtml } from "@/lib/sanitize";
import { requireAdminApi } from "@/lib/workspace";

const schema = z.object({
  title: z.string().min(1).max(200),
  categoryId: z.string().nullable().optional(),
  bodyHtml: z.string().min(1),
});

export const POST = apiHandler({
  schema,
  rateLimit: { limit: 30, windowMs: 60_000 },
  handler: async ({ body }) => {
    const member = await requireAdminApi();

    if (body.categoryId) {
      const category = await prisma.kbCategory.findFirst({
        where: { id: body.categoryId, workspaceId: member.workspaceId },
      });
      if (!category) throw new ApiError(400, "invalid_category");
    }

    const cleanHtml = sanitizeHtml(body.bodyHtml);
    const bodyText = htmlToText(cleanHtml);

    const baseSlug = slugify(body.title);
    let slug = baseSlug;
    for (
      let i = 1;
      await prisma.kbArticle.findUnique({
        where: { workspaceId_slug: { workspaceId: member.workspaceId, slug } },
      });
      i++
    ) {
      slug = `${baseSlug}-${i}`;
    }

    const article = await prisma.kbArticle.create({
      data: {
        workspaceId: member.workspaceId,
        categoryId: body.categoryId ?? null,
        title: body.title,
        slug,
        bodyHtml: cleanHtml,
        bodyText,
      },
    });

    return NextResponse.json(article);
  },
});
