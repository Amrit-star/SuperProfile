import { z } from "zod";
import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/api-handler";
import { prisma } from "@/lib/prisma";
import { requireActiveMemberApi, requireAdminApi } from "@/lib/workspace";

const schema = z.object({
  title: z.string().min(1).max(100),
  body: z.string().min(1).max(5_000),
  tags: z.array(z.string().max(30)).max(10).default([]),
});

export const GET = apiHandler({
  rateLimit: { limit: 60, windowMs: 60_000 },
  handler: async () => {
    const member = await requireActiveMemberApi();
    const responses = await prisma.cannedResponse.findMany({
      where: { workspaceId: member.workspaceId },
      orderBy: { title: "asc" },
    });
    return NextResponse.json({ responses });
  },
});

export const POST = apiHandler({
  schema,
  rateLimit: { limit: 30, windowMs: 60_000 },
  handler: async ({ body }) => {
    const member = await requireAdminApi();
    const response = await prisma.cannedResponse.create({
      data: {
        workspaceId: member.workspaceId,
        title: body.title,
        body: body.body,
        tags: body.tags,
      },
    });
    return NextResponse.json(response);
  },
});
