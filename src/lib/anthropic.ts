import Anthropic from "@anthropic-ai/sdk";

let client: Anthropic | null | undefined;

/** Returns null (not throws) when ANTHROPIC_API_KEY isn't configured, so
 * callers can fall back gracefully — same pattern as getPostmarkClient(). */
export function getAnthropicClient(): Anthropic | null {
  if (client !== undefined) return client;
  const key = process.env.ANTHROPIC_API_KEY;
  client = key ? new Anthropic({ apiKey: key }) : null;
  return client;
}
