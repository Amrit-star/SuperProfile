"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BookOpen, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useTypingBroadcast } from "@/lib/use-typing-broadcast";

type WidgetMessage = {
  id: string;
  body: string;
  senderType: "CONTACT" | "AGENT" | "SYSTEM";
  sequence: number;
  createdAt: string;
};

type KbSuggestion = { id: string; title: string; slug: string; excerpt: string };

export default function WidgetChat() {
  const searchParams = useSearchParams();
  const workspaceId = searchParams.get("workspaceId") ?? "";

  const [workspaceName, setWorkspaceName] = useState("");
  const [workspaceSlug, setWorkspaceSlug] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<WidgetMessage[]>([]);
  const [input, setInput] = useState("");
  const [agentTyping, setAgentTyping] = useState(false);
  const [agentOnline, setAgentOnline] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [suggestions, setSuggestions] = useState<KbSuggestion[]>([]);

  const conversationIdRef = useRef<string | null>(null);
  const maxSequenceRef = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const notifyTyping = useTypingBroadcast(conversationId ?? "pending", "CONTACT");

  const mergeMessages = useCallback((incoming: WidgetMessage[]) => {
    setMessages((prev) => {
      const byId = new Map(prev.map((m) => [m.id, m]));
      for (const m of incoming) byId.set(m.id, m);
      const merged = [...byId.values()].sort((a, b) => a.sequence - b.sequence);
      maxSequenceRef.current = merged.reduce((max, m) => Math.max(max, m.sequence), maxSequenceRef.current);
      return merged;
    });
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, agentTyping]);

  // Initial load: resolve visitor identity + existing conversation/history.
  useEffect(() => {
    if (!workspaceId) return;
    fetch(`/api/widget/conversation?workspaceId=${encodeURIComponent(workspaceId)}`, {
      credentials: "include",
    })
      .then((res) => res.json())
      .then((data) => {
        setWorkspaceName(data.workspaceName ?? "");
        setWorkspaceSlug(data.workspaceSlug ?? "");
        setConversationId(data.conversationId);
        conversationIdRef.current = data.conversationId;
        mergeMessages(data.messages ?? []);
        setLoaded(true);
      });
  }, [workspaceId, mergeMessages]);

  // Realtime subscription — only once we have a conversation to subscribe to.
  useEffect(() => {
    if (!conversationId) return;
    const supabase = createClient();
    const channel = supabase.channel(`conversation-${conversationId}`, {
      config: { presence: { key: "contact" } },
    });

    let typingTimeout: ReturnType<typeof setTimeout> | undefined;

    channel
      .on("broadcast", { event: "message" }, ({ payload }) => {
        mergeMessages([payload.message]);
      })
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if (payload?.from !== "AGENT") return;
        setAgentTyping(true);
        clearTimeout(typingTimeout);
        typingTimeout = setTimeout(() => setAgentTyping(false), 3000);
      })
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState<{ role: string }>();
        setAgentOnline(Object.values(state).flat().some((p) => p.role === "agent"));
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          channel.track({ role: "contact" });
          // Reconnection resync: fetch anything published while we were
          // disconnected (Realtime does not redeliver missed broadcasts).
          const res = await fetch(
            `/api/widget/messages?workspaceId=${encodeURIComponent(workspaceId)}&conversationId=${conversationId}&sinceSequence=${maxSequenceRef.current}`,
            { credentials: "include" },
          );
          if (res.ok) {
            const data = await res.json();
            mergeMessages(data.messages ?? []);
          }
        }
      });

    return () => {
      clearTimeout(typingTimeout);
      supabase.removeChannel(channel);
    };
  }, [conversationId, workspaceId, mergeMessages]);

  // KB auto-suggest: debounced search-as-you-type, same-origin fetch (the
  // iframe document is served from our own domain, so this needs no CORS
  // handling — a concrete payoff of the iframe architecture over a directly
  // mounted script).
  useEffect(() => {
    if (!workspaceId || input.trim().length < 3) {
      setSuggestions([]);
      return;
    }
    const handle = setTimeout(() => {
      fetch(`/api/kb/search?workspaceId=${encodeURIComponent(workspaceId)}&q=${encodeURIComponent(input)}`)
        .then((res) => res.json())
        .then((data) => setSuggestions(data.articles ?? []));
    }, 300);
    return () => clearTimeout(handle);
  }, [input, workspaceId]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const body = input.trim();
    if (!body) return;
    setInput("");
    setSuggestions([]);

    const res = await fetch("/api/widget/messages", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId, body }),
    });
    if (res.ok) {
      const data = await res.json();
      setConversationId(data.conversationId);
      conversationIdRef.current = data.conversationId;
      mergeMessages([data.message]);
    }
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-white dark:bg-zinc-950">
      <div className="relative shrink-0 overflow-hidden bg-gradient-to-br from-accent to-violet-600 px-4 pb-5 pt-4 text-white">
        <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
        <p className="text-sm font-semibold">{workspaceName || "Chat with us"}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-white/80">
          {agentOnline ? (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
              We&apos;re online
            </>
          ) : (
            "We'll reply as soon as we can"
          )}
        </p>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 space-y-2.5 overflow-y-auto bg-zinc-50 p-3 dark:bg-zinc-950"
      >
        {!loaded && (
          <div className="flex h-full items-center justify-center">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-zinc-300 border-t-accent" />
          </div>
        )}
        {loaded && messages.length === 0 && (
          <p className="pt-6 text-center text-sm text-zinc-400">
            Send us a message and we&apos;ll get back to you.
          </p>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const grouped = prev && prev.senderType === m.senderType;
          const isContact = m.senderType === "CONTACT";
          return (
            <div
              key={m.id}
              className={`animate-fade-in flex ${isContact ? "justify-end" : "justify-start"} ${grouped ? "" : "mt-3"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-sm ${
                  isContact
                    ? "rounded-br-md bg-accent text-accent-foreground"
                    : "rounded-bl-md bg-white text-black dark:bg-zinc-900 dark:text-white"
                }`}
              >
                {m.body}
              </div>
            </div>
          );
        })}
        {agentTyping && (
          <div className="flex justify-start">
            <div className="flex items-center gap-1 rounded-2xl rounded-bl-md bg-white px-3.5 py-2.5 shadow-sm dark:bg-zinc-900">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.3s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.15s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400" />
            </div>
          </div>
        )}
      </div>

      {suggestions.length > 0 && (
        <div className="animate-fade-in shrink-0 border-t border-border-subtle bg-white p-2.5 dark:bg-zinc-950">
          <p className="mb-1.5 flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <BookOpen className="h-3 w-3" />
            You might find this helpful
          </p>
          <ul className="space-y-1">
            {suggestions.map((s) => (
              <li key={s.id}>
                <a
                  href={`/kb/${workspaceSlug}/${s.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-lg bg-accent-soft px-2.5 py-1.5 text-xs font-medium text-accent-soft-foreground transition-colors hover:brightness-95"
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <form
        onSubmit={handleSend}
        className="flex shrink-0 items-center gap-2 border-t border-border-subtle bg-white p-3 dark:bg-zinc-950"
      >
        <input
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            notifyTyping();
          }}
          placeholder="Type a message..."
          className="flex-1 rounded-full border border-border-subtle bg-surface px-4 py-2.5 text-sm outline-none transition-shadow focus:border-accent focus:ring-4 focus:ring-accent/10"
        />
        <button
          type="submit"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground transition-transform hover:scale-105 active:scale-95"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
