"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Send, Zap } from "lucide-react";
import { useTypingBroadcast } from "@/lib/use-typing-broadcast";

type CannedResponse = { id: string; title: string; body: string };

export default function ReplyForm({ conversationId }: { conversationId: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [emailWarning, setEmailWarning] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [cannedOpen, setCannedOpen] = useState(false);
  const [cannedResponses, setCannedResponses] = useState<CannedResponse[] | null>(null);
  const notifyTyping = useTypingBroadcast(conversationId, "AGENT");

  async function toggleCanned() {
    if (!cannedOpen && cannedResponses === null) {
      const res = await fetch("/api/canned-responses");
      if (res.ok) {
        const data = await res.json();
        setCannedResponses(data.responses);
      }
    }
    setCannedOpen((v) => !v);
  }

  function insertCanned(text: string) {
    setBody(text);
    setCannedOpen(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setError(null);
    setEmailWarning(null);
    setSending(true);

    try {
      const res = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to send reply");
      }
      if (data.email && !data.email.sent) {
        setEmailWarning(
          data.email.reason === "sender_not_configured"
            ? "Saved to the conversation, but not emailed — no verified sender configured yet."
            : data.email.reason === "contact_has_no_email"
              ? "Saved to the conversation, but this contact has no email address on file."
              : "Saved to the conversation, but the email failed to send.",
        );
      }
      setBody("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="relative border-t border-border-subtle bg-surface">
      {cannedOpen && (
        <div className="animate-fade-in-scale absolute bottom-full left-3 z-10 mb-2 max-h-64 w-80 origin-bottom-left overflow-y-auto rounded-xl border border-border-subtle bg-surface shadow-lg">
          {cannedResponses === null && (
            <p className="p-3 text-sm text-zinc-400">Loading...</p>
          )}
          {cannedResponses?.length === 0 && (
            <p className="p-3 text-sm text-zinc-400">
              No canned responses yet — add some in Settings.
            </p>
          )}
          {cannedResponses?.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => insertCanned(c.body)}
              className="block w-full border-b border-border-subtle p-2.5 text-left text-sm transition-colors last:border-0 hover:bg-surface-muted"
            >
              <p className="font-medium text-black dark:text-white">{c.title}</p>
              <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{c.body}</p>
            </button>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-center gap-2 p-3">
        <button
          type="button"
          onClick={toggleCanned}
          title="Insert canned response"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border-subtle text-zinc-500 transition-colors hover:bg-surface-muted hover:text-accent"
        >
          <Zap className="h-4 w-4" />
        </button>
        <input
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            notifyTyping();
          }}
          placeholder="Write a reply..."
          className="flex-1 rounded-lg border border-border-subtle bg-surface px-3.5 py-2.5 text-sm outline-none transition-shadow focus:border-accent focus:ring-4 focus:ring-accent/10"
        />
        <button
          type="submit"
          disabled={sending}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground transition-all hover:bg-accent-hover disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
      {error && <p className="px-3 pb-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
      {emailWarning && (
        <p className="px-3 pb-2 text-sm text-amber-700 dark:text-amber-400">{emailWarning}</p>
      )}
    </div>
  );
}
