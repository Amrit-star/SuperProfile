"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Clock3 } from "lucide-react";

type Member = { id: string; email: string };

export default function ConversationActions({
  conversationId,
  status,
  assigneeId,
  members,
}: {
  conversationId: string;
  status: "OPEN" | "SNOOZED" | "RESOLVED";
  assigneeId: string | null;
  members: Member[];
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function patch(body: Record<string, unknown>) {
    setLoading(true);
    try {
      const res = await fetch(`/api/conversations/${conversationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "Failed to update conversation");
      }
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  function snoozeFor(hours: number) {
    const until = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
    return patch({ status: "SNOOZED", snoozedUntil: until });
  }

  return (
    <div className="flex items-center gap-2 text-sm">
      <select
        disabled={loading}
        value={assigneeId ?? ""}
        onChange={(e) => patch({ assigneeId: e.target.value || null })}
        className="rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5 text-sm text-zinc-700 outline-none transition-colors focus:border-accent dark:text-zinc-300"
      >
        <option value="">Unassigned</option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.email}
          </option>
        ))}
      </select>

      {status !== "SNOOZED" && (
        <button
          disabled={loading}
          onClick={() => snoozeFor(4)}
          className="flex items-center gap-1.5 rounded-lg border border-border-subtle px-3 py-1.5 font-medium text-zinc-600 transition-colors hover:bg-surface-muted dark:text-zinc-300"
        >
          <Clock3 className="h-3.5 w-3.5" />
          Snooze
        </button>
      )}

      {status !== "RESOLVED" ? (
        <button
          disabled={loading}
          onClick={() => patch({ status: "RESOLVED" })}
          className="rounded-lg bg-black px-3.5 py-1.5 font-medium text-white transition-opacity hover:opacity-90 dark:bg-white dark:text-black"
        >
          Resolve
        </button>
      ) : (
        <button
          disabled={loading}
          onClick={() => patch({ status: "OPEN" })}
          className="rounded-lg border border-border-subtle px-3.5 py-1.5 font-medium text-zinc-600 transition-colors hover:bg-surface-muted dark:text-zinc-300"
        >
          Reopen
        </button>
      )}
    </div>
  );
}
