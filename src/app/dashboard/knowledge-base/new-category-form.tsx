"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FolderPlus } from "lucide-react";

export default function NewCategoryForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await fetch("/api/kb/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      setName("");
      setOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-lg border border-border-subtle px-3.5 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-surface-muted dark:text-zinc-300"
      >
        <FolderPlus className="h-4 w-4" />
        New category
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2">
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Category name"
        className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-accent focus:ring-4 focus:ring-accent/10"
      />
      <button
        type="submit"
        disabled={saving}
        className="rounded-lg bg-black px-3.5 py-2 text-sm font-medium text-white dark:bg-white dark:text-black"
      >
        Add
      </button>
    </form>
  );
}
