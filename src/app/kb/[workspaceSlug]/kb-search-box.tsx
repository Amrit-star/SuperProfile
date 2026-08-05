"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";

type Result = { id: string; title: string; slug: string; categorySlug: string | null; excerpt: string };

export default function KbSearchBox({
  workspaceId,
  workspaceSlug,
}: {
  workspaceId: string;
  workspaceSlug: string;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);

  useEffect(() => {
    if (!q.trim()) {
      setResults([]);
      return;
    }
    const handle = setTimeout(() => {
      fetch(`/api/kb/search?workspaceId=${workspaceId}&q=${encodeURIComponent(q)}`)
        .then((res) => res.json())
        .then((data) => setResults(data.articles ?? []));
    }, 250);
    return () => clearTimeout(handle);
  }, [q, workspaceId]);

  return (
    <div className="relative mx-auto mb-10 max-w-xl">
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search help articles..."
          className="w-full rounded-full border border-border-subtle bg-surface py-3.5 pl-11 pr-4 text-sm shadow-sm outline-none transition-shadow focus:border-accent focus:ring-4 focus:ring-accent/10"
        />
      </div>
      {results.length > 0 && (
        <ul className="animate-fade-in absolute z-10 mt-2 w-full divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-lg">
          {results.map((r) => (
            <li key={r.id}>
              <Link
                href={`/kb/${workspaceSlug}/${r.slug}`}
                className="block px-4 py-3 text-left transition-colors hover:bg-surface-muted"
              >
                <p className="text-sm font-medium text-black dark:text-white">{r.title}</p>
                <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{r.excerpt}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
