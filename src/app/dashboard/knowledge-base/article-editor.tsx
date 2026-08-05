"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Heading2, Italic, List, ListOrdered, Quote, Trash2 } from "lucide-react";

type Category = { id: string; name: string };

export default function ArticleEditor({
  articleId,
  initialTitle = "",
  initialCategoryId = null,
  initialBodyHtml = "<p></p>",
  initialStatus = "DRAFT",
  categories,
}: {
  articleId?: string;
  initialTitle?: string;
  initialCategoryId?: string | null;
  initialBodyHtml?: string;
  initialStatus?: "DRAFT" | "PUBLISHED";
  categories: Category[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initialTitle);
  const [categoryId, setCategoryId] = useState(initialCategoryId ?? "");
  const [status, setStatus] = useState(initialStatus);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const editor = useEditor({
    extensions: [StarterKit],
    content: initialBodyHtml,
    immediatelyRender: false, // avoids SSR/client hydration mismatch, per Tiptap's Next.js guidance
    editorProps: {
      attributes: { class: "kb-content min-h-[320px] px-5 py-4 outline-none" },
    },
  });

  async function handleSave(publish?: boolean) {
    if (!editor || !title.trim()) {
      setError("Title is required");
      return;
    }
    setSaving(true);
    setError(null);

    try {
      const payload = {
        title,
        categoryId: categoryId || null,
        bodyHtml: editor.getHTML(),
        ...(publish !== undefined && { status: publish ? "PUBLISHED" : "DRAFT" }),
      };

      const res = articleId
        ? await fetch(`/api/kb/articles/${articleId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch("/api/kb/articles", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to save");

      if (publish !== undefined) setStatus(publish ? "PUBLISHED" : "DRAFT");

      if (!articleId) {
        router.push(`/dashboard/knowledge-base/${data.id}/edit`);
      } else {
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!articleId) return;
    if (!confirm("Delete this article? This can't be undone.")) return;
    await fetch(`/api/kb/articles/${articleId}`, { method: "DELETE" });
    router.push("/dashboard/knowledge-base");
  }

  const toolbarBtn = "flex h-8 w-8 items-center justify-center rounded-md text-zinc-600 transition-colors hover:bg-surface-muted hover:text-black dark:text-zinc-400 dark:hover:text-white";

  return (
    <div className="mx-auto max-w-3xl p-6">
      <div className="mb-5 flex items-center justify-between">
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-medium ${
            status === "PUBLISHED"
              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
              : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
          }`}
        >
          {status === "PUBLISHED" ? "Published" : "Draft"}
        </span>
        {articleId && (
          <button
            onClick={handleDelete}
            className="flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-700 dark:text-red-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        )}
      </div>

      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Article title"
        className="mb-3 w-full bg-transparent text-3xl font-bold tracking-tight text-black outline-none placeholder:text-zinc-300 dark:text-white dark:placeholder:text-zinc-700"
      />

      <select
        value={categoryId}
        onChange={(e) => setCategoryId(e.target.value)}
        className="mb-5 rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5 text-sm text-zinc-600 outline-none focus:border-accent dark:text-zinc-300"
      >
        <option value="">No category</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>

      <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-sm">
        <div className="flex gap-0.5 border-b border-border-subtle p-2">
          <button type="button" onClick={() => editor?.chain().focus().toggleBold().run()} className={toolbarBtn}>
            <Bold className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => editor?.chain().focus().toggleItalic().run()} className={toolbarBtn}>
            <Italic className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
            className={toolbarBtn}
          >
            <Heading2 className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => editor?.chain().focus().toggleBulletList().run()} className={toolbarBtn}>
            <List className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
            className={toolbarBtn}
          >
            <ListOrdered className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
            className={toolbarBtn}
          >
            <Quote className="h-4 w-4" />
          </button>
        </div>

        <EditorContent editor={editor} />
      </div>

      {error && <p className="mt-2 text-sm text-red-700 dark:text-red-300">{error}</p>}

      <div className="mt-5 flex items-center gap-2">
        <button
          onClick={() => handleSave()}
          disabled={saving}
          className="rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-surface-muted disabled:opacity-50 dark:text-zinc-300"
        >
          Save draft
        </button>
        {status === "PUBLISHED" ? (
          <button
            onClick={() => handleSave(false)}
            disabled={saving}
            className="rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-surface-muted disabled:opacity-50 dark:text-zinc-300"
          >
            Unpublish
          </button>
        ) : (
          <button
            onClick={() => handleSave(true)}
            disabled={saving}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover disabled:opacity-50"
          >
            Publish
          </button>
        )}
      </div>
    </div>
  );
}
