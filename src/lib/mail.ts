import { getPostmarkClient } from "./postmark";

/**
 * Best-effort transactional send (invites, notifications). Never throws —
 * if Postmark isn't configured yet (no server token) or the API call fails,
 * logs and returns `{ sent: false }` so callers (e.g. the invite endpoint)
 * can still succeed and show the invite link for manual sharing instead of
 * hard-failing the whole request over a non-critical side effect.
 */
export async function sendTransactionalEmail(opts: {
  to: string;
  subject: string;
  html: string;
}): Promise<{ sent: boolean; messageId?: string }> {
  const client = getPostmarkClient();
  const from = process.env.EMAIL_FROM;

  if (!client || !from) {
    console.warn(
      JSON.stringify({
        level: "warn",
        message: "email_not_sent_postmark_unconfigured",
        to: opts.to,
      }),
    );
    return { sent: false };
  }

  try {
    const result = await client.sendEmail({
      From: from,
      To: opts.to,
      Subject: opts.subject,
      HtmlBody: opts.html,
      MessageStream: "outbound",
    });
    return { sent: true, messageId: result.MessageID };
  } catch (err) {
    console.error(
      JSON.stringify({
        level: "error",
        message: "email_send_failed",
        to: opts.to,
        error: err instanceof Error ? err.message : String(err),
      }),
    );
    return { sent: false };
  }
}
