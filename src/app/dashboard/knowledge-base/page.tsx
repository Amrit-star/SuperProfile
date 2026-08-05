import Link from "next/link";
import { BookOpen, ExternalLink, FileText, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireMember } from "@/lib/workspace";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import NewCategoryForm from "./new-category-form";

export default async function KnowledgeBaseAdminPage() {
  const member = await requireMember();

  const [categories, uncategorized, workspace] = await Promise.all([
    prisma.kbCategory.findMany({
      where: { workspaceId: member.workspaceId },
      orderBy: { position: "asc" },
      include: { articles: { orderBy: { updatedAt: "desc" } } },
    }),
    prisma.kbArticle.findMany({
      where: { workspaceId: member.workspaceId, categoryId: null },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.workspace.findUniqueOrThrow({ where: { id: member.workspaceId } }),
  ]);

  return (
    <div className="p-6">
      <PageHeader
        title="Knowledge Base"
        description={
          <Link
            href={`/kb/${workspace.slug}`}
            className="inline-flex items-center gap-1 hover:text-accent"
            target="_blank"
          >
            /kb/{workspace.slug}
            <ExternalLink className="h-3 w-3" />
          </Link>
        }
        action={
          <div className="flex gap-2">
            {member.role === "ADMIN" && <NewCategoryForm />}
            <Link
              href="/dashboard/knowledge-base/new"
              className="flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4" />
              New article
            </Link>
          </div>
        }
      />

      <div className="space-y-6">
        {categories.map((cat) => (
          <div key={cat.id}>
            <h2 className="mb-2 text-sm font-semibold text-zinc-700 dark:text-zinc-300">
              {cat.name}
            </h2>
            <ArticleList articles={cat.articles} />
          </div>
        ))}

        {uncategorized.length > 0 && (
          <div>
            <h2 className="mb-2 text-sm font-semibold text-zinc-700 dark:text-zinc-300">
              Uncategorized
            </h2>
            <ArticleList articles={uncategorized} />
          </div>
        )}

        {categories.length === 0 && uncategorized.length === 0 && (
          <EmptyState icon={BookOpen} text="No articles yet — create one to get started." />
        )}
      </div>
    </div>
  );
}

function ArticleList({
  articles,
}: {
  articles: { id: string; title: string; status: "DRAFT" | "PUBLISHED" }[];
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-border-subtle bg-surface">
      {articles.map((a) => (
        <Link
          key={a.id}
          href={`/dashboard/knowledge-base/${a.id}/edit`}
          className="flex items-center justify-between border-b border-border-subtle px-4 py-3 text-sm transition-colors last:border-0 hover:bg-surface-muted"
        >
          <span className="flex items-center gap-2.5 text-black dark:text-white">
            <FileText className="h-4 w-4 text-zinc-400" />
            {a.title}
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
              a.status === "PUBLISHED"
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
            }`}
          >
            {a.status[0] + a.status.slice(1).toLowerCase()}
          </span>
        </Link>
      ))}
    </div>
  );
}
