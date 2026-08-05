import { GoogleGenAI } from "@google/genai";

let client: GoogleGenAI | null | undefined;

/** Returns null (not throws) when GEMINI_API_KEY isn't configured, so callers
 * can fall back gracefully — same pattern as getAnthropicClient/getPostmarkClient. */
export function getGeminiClient(): GoogleGenAI | null {
  if (client !== undefined) return client;
  const key = process.env.GEMINI_API_KEY;
  client = key ? new GoogleGenAI({ apiKey: key }) : null;
  return client;
}
