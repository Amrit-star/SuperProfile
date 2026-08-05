import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/workspace";
import ArticleEditor from "../article-editor";

export default async function NewArticlePage() {
  const member = await requireAdmin();
  const categories = await prisma.kbCategory.findMany({
    where: { workspaceId: member.workspaceId },
    orderBy: { position: "asc" },
  });

  return <ArticleEditor categories={categories} />;
}
