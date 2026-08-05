"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Sparkles } from "lucide-react";

function timeAgo(iso: string) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function ConversationSummary({
  conversationId,
  initialSummary,
  initialUpdatedAt,
  hasNewMessages,
}: {
  conversationId: string;
  initialSummary: string | null;
  initialUpdatedAt: string | null;
  hasNewMessages: boolean;
}) {
  const [summary, setSummary] = useState(initialSummary);
  const [updatedAt, setUpdatedAt] = useState(initialUpdatedAt);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noApiKey, setNoApiKey] = useState(false);

  async function regenerate() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/conversations/${conversationId}/summarize`, { method: "POST" });
      const data = await res.json();

      if (data.status === "skipped_no_api_key") {
        setNoApiKey(true);
        return;
      }
      if (data.summary) {
        setSummary(data.summary);
        setUpdatedAt(data.updatedAt ?? new Date().toISOString());
      }
      if (data.status === "failed") {
        setError(
          `Refresh failed (${data.reason === "timed_out" ? "the AI took too long to respond" : "an error occurred"}) — showing the last known summary.`,
        );
      }
    } catch {
      setError("Refresh failed — showing the last known summary.");
    } finally {
      setLoading(false);
    }
  }

  // Auto-regenerate whenever the conversation has content the summary
  // hasn't seen yet — this is what makes "summary updates as the
  // conversation progresses" happen, without polling.
  useEffect(() => {
    if (hasNewMessages) regenerate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, hasNewMessages]);

  if (noApiKey) return null;
  if (!summary && !loading) return null;

  return (
    <div className="animate-fade-in border-b border-border-subtle bg-gradient-to-br from-accent-soft/70 to-violet-50/40 p-4 text-sm dark:to-violet-950/10">
      <div className="mb-1.5 flex items-center justify-between">
        <p className="flex items-center gap-1.5 font-semibold text-accent-soft-foreground">
          <Sparkles className="h-3.5 w-3.5" />
          AI Summary
        </p>
        <button
          onClick={regenerate}
          disabled={loading}
          className="flex items-center gap-1 text-xs text-zinc-500 transition-colors hover:text-black disabled:opacity-50 dark:text-zinc-400 dark:hover:text-white"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          {loading ? "Updating" : "Refresh"}
        </button>
      </div>
      {summary ? (
        <p className="leading-relaxed text-zinc-700 dark:text-zinc-300">{summary}</p>
      ) : (
        <p className="text-zinc-400 dark:text-zinc-500">Generating summary...</p>
      )}
      {updatedAt && !loading && (
        <p className="mt-1.5 text-xs text-zinc-400 dark:text-zinc-500">
          Updated {timeAgo(updatedAt)}
          {error ? ` — ${error}` : ""}
        </p>
      )}
    </div>
  );
}
