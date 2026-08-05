/**
 * Email threading, defense-in-depth (documented in the README): three
 * signals, tried in order of reliability. We only actually rely on #1 and #3
 * today — #2 (a per-conversation Reply-To token) needs a custom inbound
 * domain with sub-addressing, which we don't have yet on Postmark's shared
 * inbound address; the field exists on Conversation for when that lands.
 *
 * 1. Match inbound In-Reply-To/References headers against a Message-ID we
 *    generated on a previous outbound send (most reliable — this is how
 *    virtually every mail client threads replies, per RFC 5322).
 * 2. (future) A conversation token embedded in the Reply-To address.
 * 3. A `[#<conversationId>]` tag we append to outbound subjects — survives
 *    clients that mangle threading headers entirely.
 */

export function normalizeMessageId(raw: string): string {
  return raw.trim().replace(/^</, "").replace(/>$/, "");
}

/** In-Reply-To is one id; References is a whitespace-separated list of every
 * id in the thread so far. Collect all candidates from both. */
export function extractCandidateMessageIds(inReplyTo?: string, references?: string): string[] {
  const raw = [inReplyTo, references].filter(Boolean).join(" ");
  return raw
    .split(/\s+/)
    .filter(Boolean)
    .map(normalizeMessageId);
}

const SUBJECT_TAG_RE = /\[#([a-z0-9]+)\]/i;

export function extractConversationIdFromSubject(subject?: string): string | null {
  if (!subject) return null;
  const match = subject.match(SUBJECT_TAG_RE);
  return match ? match[1] : null;
}

export function subjectWithTag(subject: string, conversationId: string): string {
  return SUBJECT_TAG_RE.test(subject) ? subject : `${subject} [#${conversationId}]`;
}

export function getHeader(headers: { Name: string; Value: string }[] | undefined, name: string) {
  return headers?.find((h) => h.Name.toLowerCase() === name.toLowerCase())?.Value;
}
