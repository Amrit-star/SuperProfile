"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

export default function CannedResponseItem({
  id,
  title,
  body,
  tags,
  canDelete,
}: {
  id: string;
  title: string;
  body: string;
  tags: string[];
  canDelete: boolean;
}) {
  const router = useRouter();

  async function handleDelete() {
    if (!confirm(`Delete "${title}"?`)) return;
    await fetch(`/api/canned-responses/${id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="p-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="font-medium text-black dark:text-white">{title}</p>
        {canDelete && (
          <button
            onClick={handleDelete}
            className="shrink-0 text-red-500 transition-colors hover:text-red-700 dark:text-red-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <p className="mt-1 text-zinc-600 dark:text-zinc-400">{body}</p>
      {tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {tags.map((t) => (
            <span
              key={t}
              className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] text-zinc-500 dark:text-zinc-400"
            >
              {t}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
