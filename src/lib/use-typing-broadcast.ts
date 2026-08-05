"use client";

import { useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";

/** Publishes an ephemeral `typing` broadcast, throttled to at most once every
 * 2s per burst of keystrokes — the receiving side clears its "typing"
 * indicator on its own timeout, so we don't need a matching "stopped typing"
 * event. Never touches Postgres; this is not durable state. */
export function useTypingBroadcast(conversationId: string, from: "AGENT" | "CONTACT") {
  const lastSentAt = useRef(0);

  return useCallback(() => {
    const now = Date.now();
    if (now - lastSentAt.current < 2000) return;
    lastSentAt.current = now;

    const supabase = createClient();
    const channel = supabase.channel(`conversation-${conversationId}`);
    channel
      .send({ type: "broadcast", event: "typing", payload: { from } })
      .finally(() => supabase.removeChannel(channel));
  }, [conversationId, from]);
}
