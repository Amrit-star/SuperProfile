"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * Mounts the Realtime subscription for one conversation. On any durable
 * event (new message, a read receipt) it just calls router.refresh() —
 * re-running the Server Component fetch is simpler than maintaining a
 * parallel client-side copy of the message list, and since Prisma is the
 * source of truth this can never show stale/duplicated data, only a few
 * hundred ms of latency. Typing/presence are ephemeral and rendered locally
 * instead, since a refresh would be the wrong tool for those.
 */
export default function RealtimeConversation({ conversationId }: { conversationId: string }) {
  const router = useRouter();
  const [visitorTyping, setVisitorTyping] = useState(false);
  const [visitorOnline, setVisitorOnline] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel(`conversation-${conversationId}`, {
      config: { presence: { key: "agent" } },
    });

    let typingTimeout: ReturnType<typeof setTimeout> | undefined;

    channel
      .on("broadcast", { event: "message" }, () => router.refresh())
      .on("broadcast", { event: "read" }, () => router.refresh())
      .on("broadcast", { event: "typing" }, (payload) => {
        if (payload.payload?.from !== "CONTACT") return;
        setVisitorTyping(true);
        clearTimeout(typingTimeout);
        typingTimeout = setTimeout(() => setVisitorTyping(false), 3000);
      })
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState<{ role: string }>();
        setVisitorOnline(Object.values(state).flat().some((p) => p.role === "contact"));
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          channel.track({ role: "agent" });
        }
      });

    return () => {
      clearTimeout(typingTimeout);
      supabase.removeChannel(channel);
    };
  }, [conversationId, router]);

  if (!visitorTyping && !visitorOnline) return null;

  return (
    <div className="flex items-center gap-1.5 border-b border-border-subtle bg-surface-muted px-4 py-1.5 text-xs text-zinc-500 dark:text-zinc-400">
      {visitorTyping ? (
        <span className="flex items-center gap-1.5">
          <span className="flex gap-0.5">
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.3s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.15s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400" />
          </span>
          Visitor is typing
        </span>
      ) : visitorOnline ? (
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Visitor online
        </span>
      ) : null}
    </div>
  );
}
