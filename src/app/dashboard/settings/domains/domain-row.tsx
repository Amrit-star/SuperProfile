"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

export default function DomainRow({
  id,
  domain,
  verificationStatus,
}: {
  id: string;
  domain: string;
  verificationStatus: "PENDING" | "VERIFIED" | "FAILED";
}) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function handleVerify() {
    setChecking(true);
    setNote(null);
    try {
      const res = await fetch(`/api/domains/${id}/verify`, { method: "POST" });
      const data = await res.json();
      if (data.note) setNote(data.note);
      router.refresh();
    } finally {
      setChecking(false);
    }
  }

  async function handleDelete() {
    if (!confirm(`Remove ${domain}?`)) return;
    await fetch(`/api/domains/${id}`, { method: "DELETE" });
    router.refresh();
  }

  const statusStyle =
    verificationStatus === "VERIFIED"
      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
      : verificationStatus === "FAILED"
        ? "bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300"
        : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300";

  return (
    <div className="flex items-center justify-between px-4 py-3 text-sm">
      <div className="min-w-0">
        <p className="truncate text-black dark:text-white">{domain}</p>
        {note && <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{note}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${statusStyle}`}>
          {verificationStatus}
        </span>
        <button
          onClick={handleVerify}
          disabled={checking}
          className="flex items-center gap-1 rounded-lg border border-border-subtle px-2 py-1 text-xs font-medium text-zinc-600 transition-colors hover:bg-surface-muted disabled:opacity-50 dark:text-zinc-300"
        >
          <RefreshCw className={`h-3 w-3 ${checking ? "animate-spin" : ""}`} />
          Check
        </button>
        <button
          onClick={handleDelete}
          className="rounded-lg border border-red-200 px-2 py-1 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40"
        >
          Remove
        </button>
      </div>
    </div>
  );
}
