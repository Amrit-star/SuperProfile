import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/workspace";
import ArticleEditor from "../../article-editor";

export default async function EditArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const member = await requireAdmin();
  const { id } = await params;

  const [article, categories] = await Promise.all([
    prisma.kbArticle.findFirst({ where: { id, workspaceId: member.workspaceId } }),
    prisma.kbCategory.findMany({
      where: { workspaceId: member.workspaceId },
      orderBy: { position: "asc" },
    }),
  ]);
  if (!article) notFound();

  return (
    <ArticleEditor
      articleId={article.id}
      initialTitle={article.title}
      initialCategoryId={article.categoryId}
      initialBodyHtml={article.bodyHtml}
      initialStatus={article.status}
      categories={categories}
    />
  );
}
