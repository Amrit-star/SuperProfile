import { z } from "zod";
import { NextResponse } from "next/server";
import { ApiError, apiHandler } from "@/lib/api-handler";
import { htmlToText } from "@/lib/kb";
import { prisma } from "@/lib/prisma";
import { sanitizeHtml } from "@/lib/sanitize";
import { requireAdminApi } from "@/lib/workspace";

type RouteCtx = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  categoryId: z.string().nullable().optional(),
  bodyHtml: z.string().min(1).optional(),
  status: z.enum(["DRAFT", "PUBLISHED"]).optional(),
});

export const PATCH = apiHandler<z.infer<typeof patchSchema>, RouteCtx>({
  schema: patchSchema,
  rateLimit: { limit: 60, windowMs: 60_000 },
  handler: async ({ body, routeCtx }) => {
    const member = await requireAdminApi();
    const { id } = await routeCtx.params;

    const existing = await prisma.kbArticle.findFirst({
      where: { id, workspaceId: member.workspaceId },
    });
    if (!existing) throw new ApiError(404, "article_not_found");

    if (body.categoryId) {
      const category = await prisma.kbCategory.findFirst({
        where: { id: body.categoryId, workspaceId: member.workspaceId },
      });
      if (!category) throw new ApiError(400, "invalid_category");
    }

    const cleanHtml = body.bodyHtml ? sanitizeHtml(body.bodyHtml) : undefined;

    const article = await prisma.kbArticle.update({
      where: { id },
      data: {
        ...(body.title && { title: body.title }),
        ...(body.categoryId !== undefined && { categoryId: body.categoryId }),
        ...(cleanHtml && { bodyHtml: cleanHtml, bodyText: htmlToText(cleanHtml) }),
        ...(body.status && { status: body.status }),
      },
    });

    return NextResponse.json(article);
  },
});

export const DELETE = apiHandler<undefined, RouteCtx>({
  rateLimit: { limit: 30, windowMs: 60_000 },
  handler: async ({ routeCtx }) => {
    const member = await requireAdminApi();
    const { id } = await routeCtx.params;

    const existing = await prisma.kbArticle.findFirst({
      where: { id, workspaceId: member.workspaceId },
    });
    if (!existing) throw new ApiError(404, "article_not_found");

    await prisma.kbArticle.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  },
});
