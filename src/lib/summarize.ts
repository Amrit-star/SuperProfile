import { getAnthropicClient } from "./anthropic";
import { getGeminiClient } from "./gemini";
import { prisma } from "./prisma";

// Cost-effective / free-tier models — this is "condense a support thread,"
// not a task that needs a flagship model. Gemini is tried first since it
// has a genuinely free tier (no billing required); Anthropic is a fallback
// if a key is configured instead. Both go through the same prompt/parsing
// shape below so swapping providers needed no change to the summarization
// logic itself — only to the one function that calls out to a model.
// "gemini-2.0-flash"/"2.5-flash" etc. returned 404s on this account ("no
// longer available to new users") — gemini-flash-latest is the alias that
// actually resolves, confirmed against the real API.
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-flash-latest";
const ANTHROPIC_MODEL = "claude-haiku-4-5-20251001";
const MAX_MESSAGES_FOR_FIRST_SUMMARY = 40;
const TIMEOUT_MS = 10_000;

const SYSTEM_PROMPT =
  "You are summarizing a customer support conversation for the agent about to handle it. " +
  "Be concise: 3-5 sentences, no pleasantries or filler. Cover exactly three things: " +
  "(1) what the customer wants, (2) what has been tried or said so far, (3) the current status.";

function formatMessages(messages: { senderType: string; body: string }[]) {
  return messages
    .map((m) => `${m.senderType === "AGENT" ? "Agent" : "Customer"}: ${m.body}`)
    .join("\n");
}

function isAiConfigured() {
  return Boolean(getGeminiClient() || getAnthropicClient());
}

async function generateText(userPrompt: string, signal: AbortSignal): Promise<string> {
  const gemini = getGeminiClient();
  if (gemini) {
    const response = await gemini.models.generateContent({
      model: GEMINI_MODEL,
      contents: userPrompt,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        // Confirmed by hitting it for real: "thinking" tokens on whatever
        // model gemini-flash-latest currently resolves to eat into
        // maxOutputTokens before the visible answer, truncating it
        // mid-sentence at low budgets. Explicitly disabling thinking
        // (thinkingBudget: 0) was rejected as an invalid argument for this
        // model variant, so the portable fix is just a generous budget
        // instead — cheap, since this is a short summary either way.
        maxOutputTokens: 1024,
        abortSignal: signal,
      },
    });
    const text = response.text;
    if (!text) throw new Error("gemini_returned_empty_response");
    return text.trim();
  }

  const anthropic = getAnthropicClient();
  if (anthropic) {
    const response = await anthropic.messages.create(
      {
        model: ANTHROPIC_MODEL,
        max_tokens: 300,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: userPrompt }],
      },
      { signal },
    );
    return response.content
      .map((block) => (block.type === "text" ? block.text : ""))
      .join("")
      .trim();
  }

  throw new Error("no_ai_provider_configured");
}

export type SummarizeResult =
  | { status: "skipped_no_new_messages" }
  | { status: "skipped_no_api_key" }
  | { status: "updated"; summary: string }
  | { status: "failed"; reason: string };

/**
 * Incremental summarization: once a conversation already has a summary, we
 * only send the *delta* (summary-so-far + new messages since then) rather
 * than replaying the whole thread on every call — directly bounds cost as
 * threads grow long, instead of context/cost scaling with total message
 * count. First-ever summary is capped to the most recent N messages for the
 * same reason on very long pre-existing threads.
 */
export async function summarizeConversation(conversationId: string): Promise<SummarizeResult> {
  const conversation = await prisma.conversation.findUniqueOrThrow({
    where: { id: conversationId },
  });

  const messageCount = await prisma.message.count({
    where: { conversationId, senderType: { in: ["AGENT", "CONTACT"] } },
  });

  if (messageCount <= conversation.aiSummarySourceCount) {
    return { status: "skipped_no_new_messages" };
  }

  if (!isAiConfigured()) return { status: "skipped_no_api_key" };

  let userPrompt: string;
  if (conversation.aiSummary) {
    const delta = await prisma.message.findMany({
      where: { conversationId, senderType: { in: ["AGENT", "CONTACT"] } },
      orderBy: { sequence: "asc" },
      skip: conversation.aiSummarySourceCount,
    });
    userPrompt =
      `Existing summary:\n${conversation.aiSummary}\n\n` +
      `New messages since that summary:\n${formatMessages(delta)}\n\n` +
      "Update the summary to incorporate the new messages. Keep the same style and length.";
  } else {
    const recent = await prisma.message.findMany({
      where: { conversationId, senderType: { in: ["AGENT", "CONTACT"] } },
      orderBy: { sequence: "desc" },
      take: MAX_MESSAGES_FOR_FIRST_SUMMARY,
    });
    userPrompt = `Conversation so far:\n${formatMessages(recent.reverse())}\n\nWrite the summary.`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const summary = await generateText(userPrompt, controller.signal);

    await prisma.conversation.update({
      where: { id: conversationId },
      data: {
        aiSummary: summary,
        aiSummaryUpdatedAt: new Date(),
        aiSummarySourceCount: messageCount,
      },
    });

    return { status: "updated", summary };
  } catch (err) {
    const reason =
      err instanceof Error && err.name === "AbortError"
        ? "timed_out"
        : err instanceof Error
          ? err.message
          : "unknown_error";
    console.error(
      JSON.stringify({ level: "error", message: "ai_summarize_failed", conversationId, reason }),
    );
    return { status: "failed", reason };
  } finally {
    clearTimeout(timeout);
  }
}
