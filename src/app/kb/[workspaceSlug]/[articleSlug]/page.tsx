import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";

export default async function PublicKbArticlePage({
  params,
}: {
  params: Promise<{ workspaceSlug: string; articleSlug: string }>;
}) {
  const { workspaceSlug, articleSlug } = await params;

  const workspace = await prisma.workspace.findUnique({ where: { slug: workspaceSlug } });
  if (!workspace) notFound();

  const article = await prisma.kbArticle.findFirst({
    where: { workspaceId: workspace.id, slug: articleSlug, status: "PUBLISHED" },
  });
  if (!article) notFound();

  return (
    <div className="min-h-full bg-zinc-50 dark:bg-black">
      <div className="mx-auto max-w-2xl px-6 py-12">
        <Link
          href={`/kb/${workspace.slug}`}
          className="mb-8 inline-flex items-center gap-1.5 text-sm font-medium text-zinc-500 transition-colors hover:text-accent dark:text-zinc-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {workspace.name} Help Center
        </Link>
        <div className="rounded-2xl border border-border-subtle bg-surface p-8 shadow-sm sm:p-10">
          <h1 className="mb-6 text-2xl font-bold tracking-tight text-black dark:text-white">
            {article.title}
          </h1>
          {/* article.bodyHtml is sanitized at write time (src/lib/sanitize.ts) on every
              create/update path — safe to render directly here. */}
          <div className="kb-content" dangerouslySetInnerHTML={{ __html: article.bodyHtml }} />
        </div>
      </div>
    </div>
  );
}
