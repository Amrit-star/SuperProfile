import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, FileText, Folder } from "lucide-react";
import { prisma } from "@/lib/prisma";
import KbSearchBox from "./kb-search-box";

export default async function PublicKbHomePage({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const workspace = await prisma.workspace.findUnique({ where: { slug: workspaceSlug } });
  if (!workspace) notFound();

  const categories = await prisma.kbCategory.findMany({
    where: { workspaceId: workspace.id },
    orderBy: { position: "asc" },
    include: { articles: { where: { status: "PUBLISHED" }, orderBy: { title: "asc" } } },
  });
  const uncategorized = await prisma.kbArticle.findMany({
    where: { workspaceId: workspace.id, categoryId: null, status: "PUBLISHED" },
    orderBy: { title: "asc" },
  });

  const isEmpty = categories.every((c) => c.articles.length === 0) && uncategorized.length === 0;

  return (
    <div className="min-h-full bg-zinc-50 dark:bg-black">
      <div className="relative overflow-hidden border-b border-border-subtle bg-gradient-to-b from-accent-soft/60 to-transparent px-6 py-16 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">Help Center</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-black sm:text-4xl dark:text-white">
          How can we help?
        </h1>
        <div className="mt-8">
          <KbSearchBox workspaceId={workspace.id} workspaceSlug={workspace.slug} />
        </div>
      </div>

      <div className="mx-auto max-w-3xl space-y-8 px-6 py-12">
        {categories
          .filter((c) => c.articles.length > 0)
          .map((cat) => (
            <div key={cat.id}>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                <Folder className="h-4 w-4 text-accent" />
                {cat.name}
              </h2>
              <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface">
                {cat.articles.map((a) => (
                  <Link
                    key={a.id}
                    href={`/kb/${workspace.slug}/${a.slug}`}
                    className="group flex items-center justify-between border-b border-border-subtle px-5 py-3.5 transition-colors last:border-0 hover:bg-surface-muted"
                  >
                    <span className="flex items-center gap-2.5 text-sm text-black dark:text-white">
                      <FileText className="h-4 w-4 shrink-0 text-zinc-400" />
                      {a.title}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-500" />
                  </Link>
                ))}
              </div>
            </div>
          ))}

        {uncategorized.length > 0 && (
          <div>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-700 dark:text-zinc-300">
              <Folder className="h-4 w-4 text-accent" />
              More articles
            </h2>
            <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface">
              {uncategorized.map((a) => (
                <Link
                  key={a.id}
                  href={`/kb/${workspace.slug}/${a.slug}`}
                  className="group flex items-center justify-between border-b border-border-subtle px-5 py-3.5 transition-colors last:border-0 hover:bg-surface-muted"
                >
                  <span className="flex items-center gap-2.5 text-sm text-black dark:text-white">
                    <FileText className="h-4 w-4 shrink-0 text-zinc-400" />
                    {a.title}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-500" />
                </Link>
              ))}
            </div>
          </div>
        )}

        {isEmpty && (
          <p className="py-12 text-center text-sm text-zinc-500 dark:text-zinc-400">
            No published articles yet.
          </p>
        )}
      </div>
    </div>
  );
}
