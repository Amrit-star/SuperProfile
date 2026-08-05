import { z } from "zod";
import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/api-handler";
import { excerpt } from "@/lib/kb";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  workspaceId: z.string().min(1),
  q: z.string().max(200).default(""),
});

// Public — used by both the public KB page's search box and the chat
// widget's auto-suggest. Substring match (ILIKE) on title/bodyText rather
// than Postgres tsvector/GIN full-text search — a deliberate scope cut given
// the realistic corpus size of one workspace's KB; documented in the README.
export const GET = apiHandler({
  schema,
  cors: true,
  rateLimit: { limit: 60, windowMs: 60_000 },
  handler: async ({ body }) => {
    if (!body.q.trim()) return NextResponse.json({ articles: [] });

    const articles = await prisma.kbArticle.findMany({
      where: {
        workspaceId: body.workspaceId,
        status: "PUBLISHED",
        OR: [
          { title: { contains: body.q, mode: "insensitive" } },
          { bodyText: { contains: body.q, mode: "insensitive" } },
        ],
      },
      include: { category: true },
      take: 5,
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({
      articles: articles.map((a) => ({
        id: a.id,
        title: a.title,
        slug: a.slug,
        categorySlug: a.category?.slug ?? null,
        excerpt: excerpt(a.bodyText),
      })),
    });
  },
});
