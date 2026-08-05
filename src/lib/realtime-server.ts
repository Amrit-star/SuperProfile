import { createClient as createSupabaseClient } from "@supabase/supabase-js";

// A trusted, server-only client used purely to publish broadcast events after
// a message/read-receipt has already been durably written via Prisma. Realtime
// here is a push *signal*, never the source of truth — clients that miss an
// event (disconnected, tab backgrounded) recover by re-fetching from our own
// REST endpoints, which read from Postgres directly.
const publisher = createSupabaseClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { realtime: { params: { eventsPerSecond: 20 } } },
);

export function conversationChannelName(conversationId: string) {
  // Channel name doubles as the tenant-isolation boundary for Realtime
  // subscriptions: conversation ids are cuids (unguessable), and a visitor's
  // browser only ever learns its own conversation's id from our own
  // cookie-authenticated API. This is a deliberate simplification over full
  // Supabase Realtime Authorization (RLS-gated private channels backed by
  // Anonymous Auth) — documented trade-off, see README.
  return `conversation-${conversationId}`;
}

type BroadcastEvent =
  | { type: "message"; message: { id: string; body: string; senderType: string; sequence: number; createdAt: string } }
  | { type: "read"; by: "AGENT" | "CONTACT"; at: string }
  | { type: "status"; status: string };

export async function broadcastToConversation(conversationId: string, event: BroadcastEvent) {
  const channel = publisher.channel(conversationChannelName(conversationId));
  await channel.send({ type: "broadcast", event: event.type, payload: event });
  // Broadcast-only channels don't need an open subscription to publish, but
  // the client library still wants the channel "joined" once per instance;
  // unsubscribe right after to avoid leaking a connection per request in a
  // serverless function.
  await publisher.removeChannel(channel);
}
