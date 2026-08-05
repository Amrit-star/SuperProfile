import { ServerClient } from "postmark";

let client: ServerClient | null | undefined;

/** Returns null (not throws) when POSTMARK_SERVER_TOKEN isn't configured yet, so
 * callers can fall back gracefully instead of crashing the request. */
export function getPostmarkClient(): ServerClient | null {
  if (client !== undefined) return client;
  const token = process.env.POSTMARK_SERVER_TOKEN;
  client = token ? new ServerClient(token) : null;
  return client;
}
