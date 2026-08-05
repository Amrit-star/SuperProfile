# Helpdesk — SuperProfile MTS Take-Home

A production-minded customer communication platform — live chat, email, a unified inbox,
knowledge base, AI issue summarization, and custom domains — built from scratch for the
SuperProfile Member of Technical Staff hiring assignment.

> Built incrementally with Claude Code, one feature at a time, each verified live against a real
> Supabase database before moving on — not written all at once and hoped-into-working. See
> `PROGRESS.md` for the full build log (what was tried, what broke, how it was verified) and
> `COMMIT_PLAN.md` for the logical commit sequence. `docs/` has the original assignment brief.

## Live Links

| | |
|---|---|
| Dashboard (sign up, create a workspace) | _TODO: fill in once deployed_ |
| Live chat widget demo page | `/demo` on the deployed URL |
| Public knowledge base | `/kb/<workspace-slug>` |
| Inbound support email | _TODO: `support@<domain>` once eu.org/custom domain resolves, or the Postmark shared address in the meantime_ |

Deployment was deliberately sequenced **after** every feature was built and verified against a
real (already-provisioned) Supabase database locally — see "Testing & Verification" below for why
that's a stronger signal than it might first look, and `PROGRESS.md` for the evidence per feature.

## Tech Stack & Why

| Layer | Choice | Why |
|---|---|---|
| App framework | Next.js 16 (App Router, TypeScript, Tailwind v4) | One deployable for dashboard + public pages + API routes + the widget's host page; App Router's Route Handlers double as a clean REST-ish API surface. |
| Hosting | Vercel | Zero-config Next.js deploys; its Domains API is also what powers custom domains (Phase 7) — using the same platform for both means no second integration to build. |
| Database / Auth / Realtime | Supabase (Postgres + Auth + Realtime) | One provider covers three needs, avoiding a second always-on process (e.g. a standalone Socket.io server) just for chat. Realtime's Broadcast/Presence primitives map directly onto typing indicators, online status, and message push without needing to enable Postgres CDC. |
| ORM | Prisma 7 (`@prisma/adapter-pg` driver adapter) | Prisma 7 requires an explicit driver adapter (no bundled query engine) — chosen over Drizzle to avoid a second learning curve for zero net benefit at this scope. |
| Email | Postmark (inbound + outbound) | Free shared inbound address works instantly with **zero DNS**, which matters a lot when the custom domain (below) is stuck in external approval. Resend is wired as a documented outbound fallback if Postmark's account-level sending approval stalls. |
| AI | Google Gemini (`gemini-2.0-flash`), Anthropic Claude as fallback | Cost-appropriate model for "condense a support thread" — not a task needing a flagship model. Gemini is primary since Google AI Studio issues a genuinely free API key with no billing required; Anthropic (`claude-haiku-4-5`) is kept as a documented fallback if `GEMINI_API_KEY` isn't set. |
| Rich text | Tiptap v3 | Confirmed React-19-compatible; used for knowledge base articles. |
| Rate limiting | In-memory sliding window | Documented scope cut — see Known Limitations. |

## Architecture Overview

```mermaid
flowchart LR
    subgraph Browser["Agent's browser"]
        Dashboard["Dashboard UI\n(Next.js Server Components)"]
    end
    subgraph ThirdParty["Any third-party website"]
        Widget["Chat widget\n(iframe, vanilla-JS loader)"]
    end
    subgraph App["Next.js app (Vercel)"]
        API["Route Handlers\n(api-handler: zod + rate-limit + logging)"]
        Proxy["proxy.ts\n(auth gate + custom-domain rewrite)"]
    end
    subgraph Supabase
        PG[("Postgres\n(Prisma)")]
        Auth["Auth"]
        RT["Realtime\n(Broadcast + Presence)"]
    end
    Postmark["Postmark\n(inbound webhook + outbound send)"]
    Anthropic["Anthropic Claude\n(summarization)"]
    Vercel["Vercel Domains API\n(custom domain + SSL)"]

    Dashboard <-->|"fetch (same-origin)"| API
    Widget <-->|"fetch (CORS)"| API
    Dashboard <-->|"session cookie"| Auth
    API --> PG
    API <-->|"write-then-broadcast"| RT
    Dashboard <-.->|"subscribe"| RT
    Widget <-.->|"subscribe"| RT
    Postmark -->|"webhook"| API
    API -->|"send"| Postmark
    API --> Anthropic
    API --> Vercel
    Proxy --> API
```

**The one architectural idea that shows up everywhere**: Postgres is always the source of truth;
Realtime, the AI summary, and even DNS/SSL state are all *derived signals* layered on top of it,
never load-bearing on their own. A dropped WebSocket, a slow LLM call, or an unverified domain
degrade to "stale until the next fetch" — never to a crash or a silent lie about state. That
pattern repeats in the chat widget (write-then-broadcast + reconnect-resync), the AI summary
(cached in Postgres, refreshed on a timeout with a visible "last known" fallback), and custom
domains (a `PENDING`/`VERIFIED`/`FAILED` status column, not an assumption).

## The 7 Required Features

### 1. Authentication & Team Management
Supabase Auth (email + password). Signup bootstraps a `Workspace` + first `WorkspaceMember`
(role `ADMIN`) in one flow. Admins invite teammates by email with a role (`ADMIN`/`AGENT`);
invite acceptance links the authed user to the pending membership row via a one-time token. RBAC
is enforced **server-side** on every mutating route — an Agent hitting an admin-only endpoint
gets a real 403, not just a hidden button.

### 2. Live Chat Widget
A vanilla-JS loader script (`public/widget-loader.js`, no build step) injects a fixed-position
`<iframe>` pointing at `/widget` on our own domain — same-origin with our API (no CORS needed for
the KB-search auto-suggest), and immune to the host page's CSS. Visitor identity is a first-party
cookie; realtime messaging is write-then-broadcast (Postgres assigns the authoritative message
`sequence`, Realtime is the push signal). Typing indicators and presence are ephemeral
broadcast/presence state, never written to Postgres. See **Real-time Architecture** below for the
reconnection story.

### 3. Email Channel
Postmark's inbound webhook (JSON, since raw MIME parsing is turned off server-side) creates or
appends to conversations. See **Email Engineering** below for threading.

### 4. Unified Inbox
One dashboard view over chat + email conversations, with channel/status/assignee filters driven
by URL search params. Snooze is a lazily-evaluated condition (no cron job): a `SNOOZED`
conversation past its `snoozedUntil` flips back to `OPEN` right before the next list query.

### 5. Knowledge Base
Tiptap-edited articles with categories and draft/publish states. All rich-text HTML is sanitized
with DOMPurify **on every write path**, not on read — `dangerouslySetInnerHTML` is always
rendering content already known to be clean. Public pages live at
`/kb/{workspaceSlug}/{articleSlug}` (shaped that way specifically so custom-domain routing, below,
can rewrite straight to them). The same search endpoint powers the public KB's search box and the
chat widget's in-conversation auto-suggest.

### 6. AI Issue Summarization
See **AI Integration** below.

### 7. Custom Domains
A verified `CustomDomain` row causes `proxy.ts` to rewrite an incoming request (matched by `Host`
header) to that workspace's public KB. Domain provisioning goes through Vercel's Domains API,
which also handles Let's Encrypt SSL automatically once DNS is verified — no separate
certificate-issuance step to build.

## Design

A restrained modern-SaaS direction: a neutral palette plus one confident accent color, real
depth via shadows rather than flat boxes, `lucide-react` icons throughout instead of text labels,
and small shared primitives (`Avatar`, `Field`, `PageHeader`, `AuthShell`) reused across pages
instead of one-off styling per screen. The chat widget got particular attention since it's what
the submission checklist actually has evaluators click through live. Caught one real bug in the
process: the Geist font was loaded via `next/font` but never actually applied — `body`'s
`font-family` was hard-coded to Arial/Helvetica the whole time, a leftover from the initial
scaffold that nobody had reason to notice until the design pass went looking.

---

## Real-time Architecture

- **Ordering**: every `Message` gets a Postgres `bigserial` `sequence` (global across the table,
  not reset per conversation — gaps are expected and harmless, monotonicity within a conversation
  is all that's guaranteed and all that's needed). Clients sort by `sequence`, never by arrival
  order, so out-of-order delivery over the WebSocket can never corrupt the displayed thread.
- **Write-then-broadcast**: an API route inserts the message (getting the authoritative sequence)
  *before* broadcasting it. Realtime is a push notification, not a store — if a client never
  receives the broadcast, it hasn't lost data, only a chance to avoid a manual refresh.
- **Reconnection**: the widget's Realtime subscription calls a REST endpoint
  (`GET /api/widget/messages?sinceSequence=`) every time its channel reaches `SUBSCRIBED` —
  including after a reconnect — to backfill anything published while it was disconnected.
  Supabase Realtime does not redeliver missed broadcasts, so this resync is load-bearing, not
  decorative.
- **Presence & typing**: both sides track `{role: 'agent' | 'contact'}` presence on the same
  per-conversation channel for online/offline status; typing indicators are a separate ephemeral
  broadcast event, throttled client-side, never persisted.
- **Tenant isolation on Realtime, and its limit**: channels are named `conversation-{cuid}` —
  unguessable, and a visitor's browser only ever learns its own conversation's id via our
  cookie-authenticated API. This is a deliberate simplification over full **Supabase Realtime
  Authorization** (RLS-gated private channels backed by Anonymous Auth), which would be the
  correct production answer. It is *not* cryptographically enforced isolation at the Realtime
  layer specifically — real authorization for every read/write still happens at the API boundary
  (see Security, below); Realtime is "just" the push layer on top of already-authorized data.

## Email Engineering

Threading tries three signals, in order of trust, documented as intentional defense-in-depth:

1. Match the inbound `In-Reply-To`/`References` headers against a `Message-ID` we generated on a
   previous outbound send in that thread — the standard, RFC 5322 way virtually every mail client
   threads replies.
2. *(Not yet applicable)* — a conversation token embedded in a per-conversation `Reply-To`
   address. This needs a custom inbound **domain** with sub-addressing, which we don't have on
   Postmark's shared inbound hash address. `Conversation.emailReplyToken` exists in the schema for
   when a real domain lands.
3. A `[#conversationId]` tag appended to outbound subjects, surviving clients that strip
   threading headers entirely.

**A subtlety the security audit caught (see below)**: none of these three signals, on their own,
prove the inbound sender actually *owns* the matched conversation — a tag isn't secret, and even
a Message-ID match deserves a second check. Every match is now additionally verified against the
conversation's actual contact email before being accepted.

Inbound uses Postmark's `StrippedTextReply` (falls back to `TextBody`) so a reply is stored as
just the new content, not the whole quoted thread. Outbound send degrades gracefully — if
`EMAIL_FROM` isn't a Postmark-verified sender yet, the reply is still recorded in the conversation
thread, with a visible "not emailed yet" warning, rather than failing the request.

## AI Integration

Summarization is **incremental**: once a conversation has a summary, only the delta (existing
summary + messages since `aiSummarySourceCount`) is sent to the model on the next call — cost and
context scale with *new* content, not total thread length. A brand-new summary caps to the most
recent 40 messages for the same reason on long pre-existing threads. Auto-triggers whenever a
conversation has messages its summary hasn't seen yet (computed by comparing message count to
`aiSummarySourceCount`), layered on the same realtime-refresh mechanism the chat widget uses — no
polling loop needed.

**Provider is swappable, and the summarization logic doesn't know or care which one is active**:
`src/lib/summarize.ts`'s `generateText()` is the single function that calls out to a model — it
tries Gemini (`gemini-2.0-flash`, genuinely free via Google AI Studio, no billing required) first,
falling back to Anthropic Claude if `GEMINI_API_KEY` isn't set. Everything above that function
(the incremental-delta logic, the timeout, the DB read/write) is provider-agnostic.

**Fallback handling, verified against a real failure, not a simulated one**: while building this,
the Anthropic account genuinely had no credit balance, so every real call returned an actual `400`
error before the Gemini switch. The code did exactly what it's designed to: caught it, logged it
structured, and the UI kept showing the last known summary with an inline "refresh failed" note —
never an infinite spinner, never a crash. That's a stronger verification than a happy-path success
would have been, and it's exactly the kind of failure this fallback path exists for regardless of
which provider is active.

**Fully working, verified end-to-end against the real API — after finding and fixing two more real
issues**: a fresh Gemini key doesn't resolve the versioned model names (`gemini-2.0-flash`,
`gemini-2.5-flash*`) — they came back either a `404` ("no longer available to new users") or a
`RESOURCE_EXHAUSTED` with an explicit `limit: 0` (a real zero allocation, not "quota used up").
Tested five model names directly against the API to find `gemini-flash-latest`, a rolling alias
that actually works on a new account (`GEMINI_MODEL` env var overrides it if this changes again).
Second issue once a model responded: summaries came back truncated mid-sentence — Gemini's
"thinking" tokens were consuming the output budget before the visible answer. Disabling thinking
explicitly was rejected as an invalid argument on this model variant, so the fix was a more
portable one: a generous `maxOutputTokens`. A real, complete, coherent summary now generates
correctly.

## Security

- **Tenant isolation**: every workspace-scoped query is `where: { id, workspaceId: member.workspaceId }`,
  never `id` alone — enforced by convention via `requireActiveMemberApi`/`requireAdminApi`
  (`src/lib/workspace.ts`), which resolve the caller's own membership server-side rather than
  trusting anything client-supplied.
- **An independent adversarial pass caught two real issues before submission**, both fixed and
  verified live (not just patched and assumed): a cross-tenant email-injection bug (the subject-tag
  threading signal had no sender-ownership check) and a cross-workspace visitor-identity collision
  (`Contact.anonId` was globally unique instead of per-workspace). Full detail, exploit scenario,
  and live verification steps for both are in `PROGRESS.md`'s Phase 8 section — left there rather
  than summarized away, since showing the finding-and-fix process is more informative than only
  presenting the "fixed" end state.
- **XSS**: DOMPurify sanitizes all KB article HTML on every write path; chat messages render
  through React's default text escaping (no `dangerouslySetInnerHTML`), so they're safe by
  construction, not by discipline.
- **CSRF**: dashboard mutations rely on Supabase's session cookie defaulting to `SameSite=Lax`
  (not sent on cross-site POST/PUT/DELETE) plus same-origin-only `fetch` calls from our own
  client code — no separate CSRF token scheme was added on top, a deliberate scope call rather
  than an oversight.
- **Webhook auth**: the Postmark inbound endpoint is public (it has to be) but gated by a
  shared-secret query param, distinct from any user-facing auth.
- **Rate limiting**: an in-memory sliding-window limiter (see Known Limitations) applied to every
  route that touches the database or an external API, except `/api/health` (deliberately —
  uptime monitors poll it, and it does nothing sensitive).

## Built vs. Skipped

**Built**: all 7 required features, end-to-end, each individually verified against a real
database (see Testing & Verification). Plus: role-based team invites, read receipts, online/typing
presence, reconnect-resync, incremental AI summarization with graceful degradation, and the
custom-domain routing mechanism.

**Stretch features** (from the assignment's optional list): none implemented yet at time of
writing — all engineering time went into making the 7 required features genuinely work end-to-end
(including catching and fixing the two security findings above) rather than spreading thinner
across stretch goals. If time remains, **Canned Responses** is next (best effort-to-value ratio:
small schema, no new infrastructure).

**Explicitly not built**, with reasoning:
- Postgres `tsvector`/GIN full-text search for the KB — `ILIKE` substring matching instead. The
  "correct" answer at real scale, but a conscious cut given the realistic size of one workspace's
  KB (dozens to low hundreds of articles); fully correct and fast enough here.
- Full Supabase Realtime Authorization (RLS + Anonymous Auth) for chat channels — unguessable
  channel names instead (see Real-time Architecture).
- A per-conversation Reply-To email token (threading signal 2) — needs a custom inbound domain
  with sub-addressing, not available on Postmark's shared address yet.
- Redis/Upstash-backed rate limiting — in-memory instead, to avoid one more external account
  dependency during the build (see Known Limitations).

## Known Limitations

- **Rate limiting is per-serverless-instance, in-memory** — it does not hold a consistent limit
  across multiple concurrent instances in production. At real scale this would be
  Redis/Upstash-backed. Chosen to avoid an additional external account during the build.
- **Vercel Domains API calls are unverified against a real project** — `src/lib/vercel-domains.ts`
  is built from documented API shape but couldn't be tested against a live Vercel project during
  development (deployment was deferred until after local testing, per plan). The domain-routing
  *mechanism itself* (Host-header rewrite) is verified live locally with a spoofed Host header;
  only the Vercel API calls (add/verify/remove) are unverified.
- **Custom email domain pending external approval** — outbound sending needs a Postmark-verified
  sender domain; a free eu.org domain request was submitted but approval timing is outside this
  project's control. Inbound email works today regardless via Postmark's shared address, which
  needs no domain at all.
- ~~AI summarization needs a `GEMINI_API_KEY`~~ — resolved; verified working end-to-end with a
  real free-tier key (see AI Integration above for the two real issues found and fixed along the
  way: a deprecated model name, and thinking-token truncation).
- **Widget visitor cookie and third-party cookie policy**: cross-site embedding needs
  `SameSite=None; Secure`, which requires HTTPS (handled in production/Vercel). Locally, this
  falls back to `Lax` for same-origin testing (`/demo`). Real-world third-party cookie
  deprecation trends are a known, unaddressed risk for genuinely cross-domain embedding at scale.
- **No pagination** on the inbox list or KB article list — acceptable at the data volumes a
  fresh workspace will have; would need it at real scale.

## Testing & Verification

Given local-only testing (deployment deferred until the app was fully verified locally — see
`PROGRESS.md`'s Phase 0 entry), verification leaned on tools that don't require a browser wherever
one wasn't strictly necessary, reserving actual browser clicks for the things that genuinely need
one (a live two-tab realtime check, clicking through the dashboard UI):

- Every phase: `tsc --noEmit` and `npm run build` clean before moving on.
- Every API route tested with real HTTP requests (curl + cookie jars for session/visitor-identity
  flows) against the actual dev server and a real (already-provisioned) Supabase database — not
  mocked.
- Email threading verified with synthetic Postmark-shaped payloads covering: a brand-new thread,
  a matching `In-Reply-To` reply, a subject-tag-only reply, an unroutable recipient, and (after
  the security fix) a forged cross-tenant injection attempt and its legitimate control case.
- The custom-domain routing mechanism verified with a spoofed `Host` header against a `VERIFIED`
  database row — a real test of the production code path, without needing real DNS.
- The AI summarization fallback verified against a genuine Anthropic API failure (insufficient
  account credit), not a simulated one.
- The tenant-isolation security fixes verified with actual exploit attempts against the running
  server (a forged email injection, a cross-workspace cookie reuse), not just code review.

Full evidence, per phase, is in `PROGRESS.md`.

## Local Setup

```bash
npm install
cp .env.example .env.local   # fill in real credentials — see comments in that file for where
                              # each one comes from (Supabase/Postmark/Anthropic/Vercel dashboards)
npx prisma generate
npx prisma migrate dev       # once DATABASE_URL/DIRECT_URL point at a real Supabase project
npm run dev
```

Two Supabase-specific gotchas worth knowing before you hit them (both documented in detail in
`PROGRESS.md`'s Phase 1 entry):
- Free-tier Supabase projects don't resolve the literal "Direct connection" hostname at all
  without a paid IPv4 add-on — use the **session pooler** (same host as the transaction pooler,
  port 5432) for `DIRECT_URL` instead.
- Under Supabase Authentication → Providers → Email, disable "Confirm email" for frictionless
  local testing (signup won't return a session immediately otherwise).

To seed sample chat/email conversations (since no real channel exists until you use the app):
```bash
npx prisma db seed
```
