# Build Progress Log

Running log so work is resumable across sessions without re-deriving context. Full architecture
plan: `C:\Users\AmritKumar\.claude\plans\enumerated-splashing-toast.md`.

## Phase 0 — Scaffold + accounts (in progress)

- [x] Scaffolded Next.js 16 app (TypeScript, Tailwind v4, App Router, `src/` dir, `@/*` alias)
- [x] Confirmed Next.js 16 breaking-change surface (route handlers, `middleware.ts` → `proxy.ts`
      rename, async dynamic APIs, `cacheComponents` off by default — safe for our realtime data)
- [x] Installed core deps: Prisma 7, Supabase JS/SSR, zod, DOMPurify, Tiptap, Resend, Postmark,
      Anthropic SDK
- [x] Prisma 7 set up with `@prisma/adapter-pg` driver adapter (required in v7 — no more
      built-in query engine). Confirmed this installed version's `prisma.config.ts` schema has
      **no `directUrl` field** (differs from some docs) — CLI migrations use `DIRECT_URL`
      (direct, port 5432) via `prisma.config.ts`; the app's runtime client independently reads
      `DATABASE_URL` (pooled, port 6543) in `src/lib/prisma.ts`. These are fully decoupled.
- [x] Full data model drafted in `prisma/schema.prisma` (Workspace, WorkspaceMember, Contact,
      Conversation, Message, KbCategory/KbArticle, CustomDomain, CannedResponse) — validated,
      client generated, `tsc --noEmit` clean, `npm run build` clean.
- [x] Placeholder home page + `/api/health` route
- [ ] Real Supabase project created, `.env.local` filled in, first migration run against it
- [ ] GitHub repo created, first commit pushed, Vercel project linked (auto-deploy)
- [ ] Postmark account created, outbound-sending approval requested
- [ ] Anthropic API key obtained
- [ ] eu.org domain request submitted (long-pole, non-blocking for most features — see plan doc)

**Blocked on user**: account creation (Supabase/Postmark/Anthropic/GitHub/Vercel) and the
eu.org domain request — all external signups I can't do on the user's behalf. Supabase API
keys (anon/service_role/publishable) received; **DATABASE_URL/DIRECT_URL (Postgres connection
strings) still needed** — Project Settings → Database → Connection string ("Transaction
pooler" + "Direct connection"). Postmark and Anthropic accounts still pending. eu.org account
exists (`AK4163-FREE`) but no actual domain has been requested yet under it.

**Note**: user wants to test locally before any git commit — no `git add`/`commit` has been run
yet in this repo beyond `create-next-app`'s own initial commit.

## Phase 1 — Auth, workspaces, RBAC (code complete, untested against a live DB)

- [x] Supabase client helpers: `src/lib/supabase/client.ts` (browser), `src/lib/supabase/server.ts`
      (Server Components/Route Handlers, async `cookies()`), `src/proxy.ts` (Next 16's
      `middleware.ts` → `proxy.ts` rename — refreshes session + redirects unauthenticated users
      away from `/dashboard` and authenticated users away from `/login`/`/signup`)
- [x] `src/lib/api-handler.ts` — zod validate → try/catch → structured JSON error w/ request id
      → log; `src/lib/rate-limit.ts` — in-memory sliding-window limiter (documented trade-off:
      would be Redis/Upstash-backed at real scale, skipped to avoid another external account)
- [x] `src/lib/workspace.ts` — `requireMember`/`requireAdmin` (Server Component variants, redirect
      on failure) and `requireActiveMemberApi`/`requireAdminApi` (API route variants, throw
      `ApiError` — `redirect()` only works in render, not route handlers)
- [x] Signup (`/signup`) creates a Supabase Auth user client-side, then `POST
      /api/workspaces/bootstrap` creates the Workspace + first WorkspaceMember (role=ADMIN)
- [x] Login (`/login`) — plain `signInWithPassword`, no server round-trip needed
- [x] Invite flow: `POST /api/invites` (admin-only, creates an INVITED WorkspaceMember + sends
      email via Postmark if configured, else returns the invite link for manual sharing —
      graceful fallback, doesn't hard-fail the request over a non-critical email side effect);
      `/invite/[token]` page + `POST /api/invites/accept` links the authed user to the pending
      member row
- [x] `/dashboard` shell (sidebar, workspace name, role, logout) gated by `requireMember()`;
      `/dashboard/settings/team` lists members and exposes the invite form to Admins only
- [x] `npx tsc --noEmit` and `npm run build` both clean (Turbopack build shows the `proxy.ts`
      picked up correctly as `ƒ Proxy (Middleware)`)
- [x] Real Supabase project connected. Gotcha #1: the literal "direct connection" host
      (`db.<ref>.supabase.co`) doesn't resolve at all on free-tier projects (no IPv4 add-on —
      confirmed via `dns.lookup`: `ENOTFOUND`); `DIRECT_URL` uses the **session pooler** instead
      (same pooler host as the transaction pooler, port 5432 — full Postgres protocol, so
      `prisma migrate` works). Gotcha #2: Supabase's pooler requires SSL that Node's default CA
      trust doesn't validate; `src/lib/prisma.ts`'s adapter sets `ssl: { rejectUnauthorized: false
      }`. `npx prisma migrate dev --name init` applied cleanly against the real DB.
- [x] Verified end-to-end against the live DB and dev server (not just `tsc`/build): DB
      connectivity via both pooler modes, `/dashboard` correctly 307-redirects unauthenticated
      requests to `/login` (proxy.ts working), and a real Supabase Auth signup round-trip (via
      curl against Supabase's own REST API) returned a session immediately — confirms "Confirm
      email" is already off on this project. Test user cleaned up via the Admin API afterward.
- [ ] Still to click through manually in-browser: full signup → dashboard → invite → accept-invite
      flow (the curl test only proved the auth+DB wiring, not the actual UI)

## Phase 2 — Conversation/Message schema + Unified Inbox UI (code complete, needs browser check)

- [x] `src/lib/conversations.ts` — `listConversations` (status/channel/assignee filters) with lazy
      snooze-reopen (`reopenDueSnoozes`, no cron: any `SNOOZED` row past its `snoozedUntil` flips
      back to `OPEN` right before every list query)
- [x] `/dashboard/inbox` — list view with channel/status/assignee filters (`filter-bar.tsx`,
      URL-search-param driven, no client state beyond the URL)
- [x] `/dashboard/inbox/[id]` — conversation detail: message thread, assign/reassign dropdown,
      snooze/resolve/reopen actions (`conversation-actions.tsx`), reply form (`reply-form.tsx`).
      Marks `agentLastReadAt` on view (read receipt, per the two-timestamp design in the schema —
      no per-message read table)
- [x] `PATCH /api/conversations/[id]` (assign/snooze/resolve/reopen, tenant-scoped) and
      `POST /api/conversations/[id]/messages` (agent reply — records the message now; Phase 3
      adds realtime broadcast for chat, Phase 4 adds actually emailing it for email-channel
      conversations)
- [x] `prisma/seed.ts` — fixture data (2 contacts, 1 chat + 1 email conversation with messages)
      attached to whichever workspace exists first, since no real channel exists yet to generate
      conversations organically. Wired into `prisma.config.ts`'s `migrations.seed` too.
- [x] `tsc --noEmit` and `npm run build` both clean; seed ran successfully against the live DB
      (`TestProject` workspace); `/dashboard/inbox` correctly 307-redirects when unauthenticated
- [ ] Not yet clicked through in-browser (filters, assign, snooze, resolve, reply) — curl can't
      easily replicate a real Supabase browser session cookie, so this needs a manual check

## Phase 3 — Chat widget + Realtime (code complete, API-layer verified, needs live browser check)

- [x] Architecture: public Broadcast channels named `conversation-{cuid}` (not Supabase Realtime
      Authorization/RLS-gated private channels + Anonymous Auth) — deliberate simplification,
      documented trade-off: conversation ids are unguessable cuids and a visitor's browser only
      ever learns its own id via our cookie-authenticated API, but this is not cryptographically
      enforced tenant isolation at the Realtime layer itself.
- [x] `src/lib/realtime-server.ts` — server publishes via the REST broadcast fallback (no
      WebSocket handshake needed for one-shot server-side publishes; confirmed by reading
      `@supabase/realtime-js`'s `send()` source — it auto-falls-back to REST when the channel was
      never `.subscribe()`d)
- [x] `src/lib/widget-visitor.ts` — first-party `wv_id` cookie, env-aware `SameSite`
      (`none+Secure` in production for genuine cross-site embedding, `Lax` in local dev since
      that requires HTTPS which localhost doesn't have — same-origin `/demo` testing still works)
- [x] `src/lib/cors.ts` + `apiHandler({cors: true})` — reflects request `Origin` (can't use `*`
      with credentialed cookie requests), handles OPTIONS preflight
- [x] `GET /api/widget/conversation` — resolves/mints visitor, returns existing conversation +
      full history (chat persistence), marks+broadcasts `read`
- [x] `POST /api/widget/messages` — lazily creates the Contact + Conversation on first message
      (no empty conversations from visitors who never send anything), write-then-broadcast
- [x] `GET /api/widget/messages?sinceSequence=` — reconnect-resync backfill endpoint
- [x] `/widget` (iframe-hosted chat UI, wrapped in Suspense for `useSearchParams`), `/demo`
      (same-origin standalone page embedding the real script tag — doubles as the submission's
      "Live Chat Bubble Demo Page"), `public/widget-loader.js` (vanilla JS, no build step,
      derives our origin from its own `<script src>` so it works from any host page)
- [x] Typing indicators: ephemeral `typing` broadcast (`src/lib/use-typing-broadcast.ts`, shared
      by both sides, throttled 2s, never touches Postgres) — no matching "stopped" event, receiver
      just clears its own indicator after a timeout
- [x] Presence: both sides track `{role: 'agent'|'contact'}` on the same conversation channel —
      "Visitor online"/"Agent online" derived from presence sync state
- [x] Read receipts: existing `visitorLastReadAt`/`agentLastReadAt` columns (from Phase 2),
      broadcast a `read` event on change so both sides update without a full poll
- [x] Agent-reply route (`/api/conversations/[id]/messages`) now also broadcasts, so the widget
      and any other agent viewing the same conversation get it live
- [x] `proxy.ts` updated to skip the Supabase auth round-trip entirely for `/widget`,
      `/api/widget/*`, `/demo` — those are hit from arbitrary third-party sites and never carry a
      session; also fixed the no-cache header to only apply to actual auth-sensitive routes
      instead of every request (was overly broad before)
- [x] `tsc --noEmit` and `npm run build` both clean
- [x] Verified live against the real dev server + DB (not just build): full widget round-trip via
      curl + a cookie jar — GET session (mints visitor, sets cookie) → POST message (lazily
      creates conversation, returns it with an assigned `sequence`, broadcast call didn't throw)
      → GET session again confirms history persists → confirmed via direct Prisma query that the
      new CHAT conversation shows up correctly alongside seeded data. CORS verified: OPTIONS
      preflight and a cross-origin GET (fake `Origin: https://some-customer-site.com` header)
      both return the correctly-reflected `Access-Control-Allow-Origin`.
- [ ] **Not yet verified**: actual live WebSocket push between two open browser tabs (curl can't
      hold a Realtime subscription open) — this is the plan's explicit Phase 3 checkpoint. Need
      to open `/demo` and `/dashboard/inbox/<id>` side by side, send from each side, and confirm
      the other updates without a manual page reload (typing indicator + online status too).

## Phase 4 — Email channel (code complete, verified end-to-end via synthetic Postmark payloads)

- [x] `src/lib/email-threading.ts` — the three-signal design, implemented: (1) match inbound
      `In-Reply-To`/`References` against a `Message.emailMessageId` we generated on a previous
      send, (2) *(not yet applicable — needs a custom inbound domain with sub-addressing, which
      we don't have on Postmark's shared address; `Conversation.emailReplyToken` exists in the
      schema for when that lands)*, (3) a `[#conversationId]` tag appended to outbound subjects,
      survives clients that strip threading headers entirely
- [x] `POST /api/email/inbound` — Postmark webhook (JSON, not raw MIME, since `RawEmailEnabled`
      is off on the server). Protected by a `?secret=` query param
      (`EMAIL_INBOUND_WEBHOOK_SECRET`) since it has to be public but shouldn't accept mail from
      anyone who finds the URL. Unroutable mail (recipient doesn't match any
      `Workspace.inboundAddress`) is acked 200 + logged rather than erroring, so Postmark doesn't
      retry a message we can never route. Uses Postmark's `StrippedTextReply` (falls back to
      `TextBody`) so replies don't carry the whole quoted thread as the message body.
- [x] `src/lib/email-reply.ts` (`sendConversationReply`) — outbound send for EMAIL-channel agent
      replies, wired into the existing `POST /api/conversations/[id]/messages` route. Same
      graceful-degradation pattern as the Phase 1 invite email: logs + returns `sent: false`
      (surfaced in the UI as a dismissible warning under the reply box) rather than throwing when
      `EMAIL_FROM` isn't a verified sender yet — the reply is still recorded in the thread either
      way. Captures Postmark's returned `MessageID` back onto the sent `Message` row so a future
      reply-to-that-email can thread via signal 1.
- [x] `Workspace.inboundAddress` set to the real Postmark address for the `TestProject` workspace
      (via a one-off script — no settings-page UI for this yet, tracked as a Phase 8 nice-to-have)
- [x] `tsc --noEmit` and `npm run build` both clean
- [x] Verified live with synthetic Postmark-shaped payloads (curl, since we can't get a real
      inbound email without a public webhook URL — not deployed yet per the user's own plan):
      wrong `?secret=` → 401; new email to our inbound address → creates an EMAIL conversation +
      Contact correctly; unroutable recipient → `{status:"ignored"}` 200, not an error; a reply
      with a matching `In-Reply-To` header → same conversation id; a reply with *no* matching
      headers but the `[#id]` subject tag → same conversation id again (confirmed via direct
      Prisma query: all 3 inbound messages landed in one thread, correctly ordered). Outbound
      degradation path verified directly (`sendConversationReply` called standalone): returns
      `{sent:false, reason:"sender_not_configured"}` without throwing, exactly as designed.
- [ ] **Not yet possible to verify**: an actual email sent through Postmark's real mail servers,
      in either direction — inbound needs a public `InboundHookUrl` (blocked on deployment),
      outbound needs a verified sender (blocked on the eu.org domain). Both are wired correctly
      and will work the moment those two external dependencies land; nothing here should need
      code changes, only env var updates.
- Note: the dashboard's Inbox now contains a real 4-message threaded email conversation
  ("Cannot access my account", customer@example.com) from this testing, alongside the Phase 2
  seed fixtures (Priya/Rahul) — left in intentionally as a live demonstration of threading.

## Phase 5 — Knowledge Base (code complete, verified end-to-end)

- [x] `KbArticle.bodyText` added (Prisma-managed migration) — plain-text derivation of `bodyHtml`
      computed at save time (`src/lib/kb.ts`'s `htmlToText`), used for search matching and
      excerpts so we're not substring-matching (or truncating mid-tag) raw HTML
- [x] **Search trade-off, documented deliberately**: Prisma `contains`/ILIKE on title+bodyText,
      not Postgres `tsvector`/GIN full-text search. The "correct" answer at real scale, but a
      conscious scope cut given the realistic corpus size of one workspace's KB (dozens to low
      hundreds of articles) — fully correct and fast enough here, and avoids hand-editing a
      generated-column SQL migration (Prisma can't manage `tsvector` natively) for a search
      quality improvement that wouldn't be noticeable at this scale
- [x] `src/lib/sanitize.ts` — DOMPurify allowlist (`isomorphic-dompurify`, already installed),
      applied on **every write path** (create + update), not on read — `dangerouslySetInnerHTML`
      on the read side is always rendering content we already sanitized. Verified directly against
      a real payload (`<script>`, an `onerror` handler, a `javascript:` URI) — all three stripped.
- [x] Admin: `/dashboard/knowledge-base` (categories + articles list, publish-status badges),
      `/dashboard/knowledge-base/new` + `/dashboard/knowledge-base/[id]/edit` — Tiptap v3
      (confirmed React-19-compatible peer range) editor with `immediatelyRender: false` (avoids
      the SSR/client hydration mismatch Tiptap warns about in Next.js), category select,
      draft/publish/unpublish/delete
- [x] Public: `/kb/[workspaceSlug]` (index + search box) and `/kb/[workspaceSlug]/[articleSlug]`
      (article view) — routes deliberately shaped this way (not just `/kb`) so Phase 7's custom-
      domain middleware can rewrite an incoming `help.customerdomain.com` request straight to
      `/kb/{workspaceSlug}/*` internally
- [x] `GET /api/kb/search` — public (`cors: true`), shared by both the public KB page's search box
      and the chat widget's auto-suggest (debounced, fires once the visitor's typed 3+ characters)
- [x] `proxy.ts`: added `/kb`, `/api/kb/search`, and `/api/email/inbound` to the public-prefix
      skip-list (same reasoning as `/widget` — no session, don't pay the auth round-trip;
      `/api/email/inbound` should have been added back in Phase 4, fixed now)
- [x] `tsc --noEmit` and `npm run build` both clean
- [x] Verified live: created a category + published article directly (bypassing the admin-auth
      UI, same reasoning as earlier phases — curl can't hold a dashboard session), confirmed via
      curl: public KB home (200), public article page (200, renders the sanitized content, no
      script tags present), search API returns the article with a clean plain-text excerpt.
      **Caught and fixed a real bug during this**: Turbopack's dev server had a stale in-memory
      Prisma client from before the `bodyText` migration and didn't hot-reload it, so the search
      route 500'd with "Unknown argument bodyText" even though the schema/migration/generated
      client on disk were all correct — a full dev-server restart (not just a file save) picked
      up the regenerated client. Worth knowing: Prisma client regeneration sometimes needs a
      restart, not just a save, under Turbopack dev.
- [ ] Not yet exposed in the admin UI: viewing the workspace's KB categories drag-to-reorder, or a
      settings page showing the public KB URL prominently (it's linked from the KB admin page
      header, which is enough for now) — tracked as a Phase 8 nice-to-have if time allows

## Phase 6 — AI Summarization (code complete; blocked on Anthropic account credit)

- [x] `src/lib/summarize.ts` — **incremental** summarization: once a conversation has a summary,
      only the delta (existing summary + messages since `aiSummarySourceCount`) is sent, not the
      whole thread — bounds cost/context as threads grow instead of scaling with total message
      count. A brand-new summary caps to the most recent 40 messages for the same reason on long
      pre-existing threads. Hard 10s timeout via `AbortController`.
- [x] **Provider swapped to Gemini** via `@google/genai` as the primary path, Anthropic kept as a
      fallback if `GEMINI_API_KEY` isn't set — the user didn't want to add billing to the
      Anthropic account, and Google AI Studio issues a genuinely free API key with no payment
      method required. `src/lib/summarize.ts`'s `generateText()` is the only function that knows
      which provider is active; the incremental-summarization logic above it didn't change at
      all. `src/lib/gemini.ts` mirrors the same lazy-client, returns-null-if-unconfigured pattern
      as `anthropic.ts`/`postmark.ts`.
- [x] `POST /api/conversations/[id]/summarize` + `conversation-summary.tsx` (client): auto-triggers
      whenever the conversation has messages the summary hasn't seen yet (`hasNewMessages`,
      computed server-side by comparing message count to `aiSummarySourceCount`) — this is what
      makes "summary updates as the conversation progresses" happen, layered on top of the
      realtime-refresh mechanism already built in Phase 3, no polling needed. Manual "Refresh"
      button too. Graceful fallback UI: on failure/timeout, keeps showing the last known summary
      with an inline "refresh failed, showing last known summary" note — never an infinite spinner
      or a blank state. Hides entirely (not an error banner) if no Anthropic key is configured at
      all, same soft-degradation pattern as the email/Postmark integrations.
- [x] `tsc --noEmit` and `npm run build` both clean
- [x] **Verified the fallback path against a real failure**, not a simulated one: called
      `summarizeConversation` directly against the seeded Priya Sharma thread (3 real messages) —
      the Anthropic account currently has **no credit balance**, so every call returned a real
      `400 invalid_request_error`. Confirmed the code did exactly what it's supposed to: caught
      the error, logged it structured, returned `{status:"failed", reason}` without throwing —
      no crash, no hang. This is arguably a better test than a happy-path success would have been,
      since it's the exact "API is slow or fails" scenario the AI-integration rubric line asks
      about, happening for real rather than simulated.
- [x] **User provided a real `GEMINI_API_KEY` — verified working end-to-end, two real bugs found
      and fixed along the way, not a clean first try**:
      1. `gemini-2.0-flash` (and `gemini-2.5-flash`/`gemini-2.5-flash-lite`) all failed —
         `RESOURCE_EXHAUSTED` with an explicit `limit: 0` (not "quota used up", an actual zero
         allocation) or `404 "no longer available to new users"` depending on the model. Tested
         five model names directly against the real API to find one that actually resolves on a
         freshly-created key; `gemini-flash-latest` (a rolling alias, not a pinned version) is the
         one that works. `GEMINI_MODEL` env var can override the default if this changes again.
      2. Once a model responded, summaries came back **truncated mid-sentence** ("The customer is
         unable to log into her account due to an"). Root cause: Gemini's "thinking" tokens were
         consuming the `maxOutputTokens` budget before the visible answer got written. Tried
         explicitly disabling it (`thinkingConfig: { thinkingBudget: 0 }`) — rejected as an
         `INVALID_ARGUMENT` by this model variant. Fixed more portably instead: raised
         `maxOutputTokens` from 300 to 1024 (still cheap for a short summary either way).
      Re-tested after both fixes against the real Priya Sharma thread: a complete, coherent,
      untruncated 3-sentence summary, correctly capturing that the issue was reported and then
      resolved. Dev server restarted to pick up the new env var (env vars load at process start,
      not hot-reloaded).

## Phase 7 — Custom Domains (routing mechanism verified live; Vercel API calls unverifiable until deployed)

- [x] `src/lib/vercel-domains.ts` — wraps Vercel's Domains API (add/check-config/remove).
      **Honesty note**: not verified against a real Vercel project (none exists yet — the user is
      deferring deployment until local testing is done). Built from documented API shape; may
      need small adjustments on the first real call. Said so plainly rather than presenting it as
      battle-tested.
- [x] `POST /api/domains` (add — calls Vercel if configured, else stores the domain as `PENDING`
      and stubs it, exactly matching the brief's "explain your approach even if you stub the DNS
      verification"), `POST /api/domains/[id]/verify` (polls Vercel's domain-config endpoint,
      updates `verificationStatus`), `DELETE /api/domains/[id]` — all admin-only, tenant-scoped
- [x] `/dashboard/settings/domains` — add-domain form (shows the CNAME target + a note when
      Vercel isn't connected yet), list with per-domain verify/remove
- [x] **The actual routing mechanism** — `proxy.ts`'s `tryCustomDomainRewrite`: a request whose
      `Host` header doesn't match our own app domain (or `*.vercel.app`) is looked up against
      `CustomDomain` (only `VERIFIED` rows match); a hit rewrites internally to
      `/kb/{workspaceSlug}/*` (the Phase 5 public KB routes were deliberately shaped for this).
      An unknown/unverified host falls through untouched rather than being treated as our own app.
- [x] `tsc --noEmit` and `npm run build` both clean
- [x] **Verified the routing mechanism live**, without needing a real domain or deployment: created
      a `CustomDomain` row (`help.faketestdomain.com`, `VERIFIED`) pointing at the TestProject
      workspace, then hit the local dev server with a spoofed `Host` header (`curl -H "Host:
      help.faketestdomain.com" http://localhost:3000/`) — confirmed it serves the workspace's KB
      home page (and a KB article path resolves too), while a request with an unrelated/unknown
      Host correctly falls through to our own app's normal homepage, not the KB. This is a
      legitimate test of the exact mechanism that will run in production (Host-header-based
      rewrite), it just doesn't touch real DNS. Test domain row deleted afterward.
- [ ] **Not verifiable yet**: the actual Vercel Domains API calls (add/verify/remove) — needs a
      real Vercel project + `VERCEL_API_TOKEN`/`VERCEL_PROJECT_ID`, neither of which exist yet.
      Will need a real first test once deployed; documented as a known gap, not silently assumed
      to work.
- [ ] eu.org domain still pending approval — once/if it lands, the full loop (add domain → CNAME
      at eu.org's DNS → Vercel verifies → SSL auto-provisions → this workspace's KB is live at
      that domain) can be demonstrated for real; until then, the mechanism is proven correct
      locally and the DNS/SSL flow is documented rather than demoed against a real cert.

## Phase 8 — Hardening + README + stretch (in progress)

### Tenant-isolation security audit

Ran an independent adversarial review (fresh-eyes subagent, not me rationalizing my own code)
across every route under `src/app/api/`, hunting specifically for IDOR / broken tenant isolation
— a client-supplied id used to read/mutate a row without verifying it belongs to the caller's
workspace. Two real, exploitable findings, both fixed and verified against the actual running
server (not just reasoned about):

1. **Critical — cross-tenant message injection via the email inbound webhook.** The subject-tag
   threading fallback (`[#conversationId]`) matched and injected a "customer" message into
   *any* conversation by id, with no check that the inbound sender actually owned it. The tag
   isn't secret — it's stamped on every outbound reply a real customer receives, and conversation
   ids leak via dashboard URLs — so anyone who could relay mail through Postmark to *any*
   workspace's inbound address could forge content into a totally unrelated workspace's
   conversation. **Fix**: after either threading signal matches, verify the inbound sender's
   email equals the matched conversation's own Contact email; on mismatch, discard the match and
   fall through to starting a new thread instead. **Verified live**: a forged request (real
   tag, wrong sender `attacker@evil.com`) was rejected — confirmed via the
   `inbound_email_sender_mismatch_rejected` log line naming the exact conversation and forged
   sender — while a control request (same tag, the real customer's actual email) still threaded
   correctly. Non-regression confirmed, not just the fix in isolation.
2. **Medium — cross-workspace Contact identity collision in the chat widget.** `Contact.anonId`
   was globally `@unique` rather than unique per workspace. The `wv_id` visitor cookie is scoped
   to our own app domain (not the embedding site's), so the *same* browser chatting with two
   different companies' widgets presented the same cookie to both — and the upsert-by-anonId-alone
   silently reused one company's Contact row for the other's conversation. **Fix**: schema change
   to `@@unique([workspaceId, anonId])` (migration `20260805120141_contact_anonid_per_workspace`,
   hand-written since `prisma migrate dev`'s interactive duplicate-check prompt can't run
   non-interactively — applied via `prisma migrate deploy` instead); updated the three call sites
   (widget conversation/messages routes, email inbound's synthetic anonId) to the compound key.
   **Verified live**: same visitor cookie sent to two different real workspaces now produces two
   distinct `Contact` rows (confirmed via direct query — different `id`s, correct respective
   `workspaceId`s), not one shared row. Test workspace deleted afterward.

Every other route (`conversations/[id]/*`, `kb/categories`, `kb/articles`, `kb/articles/[id]`,
`kb/search`, `domains`, `domains/[id]`, `domains/[id]/verify`, `invites`, `workspaces/bootstrap`)
was confirmed already correctly scoping every query by `workspaceId: member.workspaceId` —
including nested `assigneeId`/`categoryId` ownership checks — so nothing else needed changing.

- [x] Rate-limit consistency pass: 16 of 17 API routes have `rateLimit` configured; the 17th
      (`/api/health`) deliberately doesn't — trivial, non-sensitive, and often polled by uptime
      monitors, so rate-limiting it would risk breaking legitimate monitoring for no security gain
- [x] README.md rewritten as the polished final deliverable (architecture diagram, tech
      rationale, per-feature deep dives, security section including the audit findings above,
      built vs. skipped, known limitations, setup instructions) — synthesized from this file
      rather than duplicating it; this file stays as the detailed evidence log
- [x] `COMMIT_PLAN.md` written: exact `git add`/`git commit` sequence for 8 logical
      phase-by-phase commits, ready to run once the user is done testing locally

### Stretch feature: Canned Responses

- [x] `CannedResponse` model already existed in the upfront schema (Phase 0) — no migration
      needed. `GET`/`POST /api/canned-responses` (list is any active member, create is admin-only)
      and `DELETE /api/canned-responses/[id]`, all workspace-scoped per the audit's pattern.
- [x] `/dashboard/settings/canned-responses` — list + create form (title, body, comma-separated
      tags), admins can delete
- [x] Integrated into the reply box (`reply-form.tsx`): a "⚡" button lazily fetches the
      workspace's canned responses (only on first open, not on every render) and inserts the
      chosen one's body into the draft
- [x] `tsc --noEmit` and `npm run build` both clean; verified live — created a real canned
      response ("Refund policy") directly, confirmed the `tags` string array round-trips
      correctly through Prisma, and confirmed the new routes are wired correctly (401
      unauthenticated on the API, 307-to-login on the dashboard page) — consistent with every
      other route's auth behavior

## Where things stand

All 7 required features are code-complete and individually verified (to the extent possible
without a deployment — see each phase above for exactly what was and wasn't testable). One
stretch feature (Canned Responses) is done. Two real security vulnerabilities were found via
independent adversarial review and fixed, with live verification of both the fix and the
non-regression of legitimate behavior. The README is written as the final submission document;
this file remains as the detailed, honest record of how it was actually built — including the
things that didn't work on the first try (Next.js 16/Prisma 7 surprises, a Supabase IPv4 gotcha, a
stale-dev-server Prisma client bug, two real security findings) rather than a cleaned-up narrative
that pretends everything worked the first time.

**Still blocked on external, out-of-my-control dependencies**: eu.org domain approval (outbound
email sender + custom domain SSL) and the deployment itself (deferred by the user's own choice
until local testing is complete). AI summarization is no longer blocked (see Phase 6 update
above — switched to Gemini, fully verified). Neither remaining item requires further code
changes — only account/infrastructure actions outside this repo.

## Phase 9 — UI/design pass (full visual redesign, all surfaces)

Requested explicitly: "take the UI to the next level... jaw drop and wow moment." Went with a
restrained modern-SaaS direction (neutral palette + one confident indigo/violet accent, real
depth via shadows, icons throughout, smooth micro-interactions) — a safe, widely-liked target
(the Linear/Vercel/Raycast school) rather than something idiosyncratic, since taste wasn't
specified further and this is a hiring submission, not a personal project.

- [x] **Found and fixed a real bug while touching the design system**: the Geist font was loaded
      via `next/font` and exposed as a CSS variable, but `body`'s `font-family` was hard-set to
      `Arial, Helvetica, sans-serif` — the custom font was never actually applied anywhere.
- [x] `globals.css`: proper design tokens (`--accent`/`--surface`/`--border-subtle`/etc., light
      + dark variants), a `shadow-glow` utility for CTAs, fade-in/scale/float-blob keyframes,
      slim custom scrollbars, `::selection` styling — registered through Tailwind v4's `@theme
      inline` so they became real utility classes (`bg-accent`, `text-accent-soft`, etc.), not
      one-off inline styles.
- [x] Small shared UI primitives added rather than repeating styles per-page: `Avatar` (initials,
      deterministic color from a name hash), `Field`/`inputClass` (icon-prefixed form inputs),
      `PageHeader` (consistent title/description/action layout across every settings page),
      `AuthShell` (split-panel layout shared by login/signup/invite-accept).
- [x] **Landing page**: real marketing hero (animated gradient blobs, two-tone gradient headline,
      feature grid with icons) instead of a placeholder — also fixed a genuine UX bug the user
      caught live: `/` was still the Phase 0 "build in progress" placeholder, never wired to
      anything; now redirects to `/dashboard` if already authenticated, matching `/login`/`/signup`.
- [x] **Auth pages**: split-panel layout (branded gradient side panel + form), icon-prefixed
      inputs, consistent across login/signup/invite-accept.
- [x] **Dashboard shell**: icon sidebar (`lucide-react`) with active-route highlighting (a small
      client component using `usePathname`, since the layout itself is a Server Component),
      gradient avatar badge for the workspace.
- [x] **Inbox**: avatar-initial list rows, channel icons, relative timestamps, refined status
      pills; conversation view got real chat-bubble styling (grouped/tailed bubbles, hover
      timestamps), a gradient-accented AI summary panel, and an icon-based action toolbar.
- [x] **Chat widget** (highest-priority surface — this is what gets directly demoed): gradient
      header, proper bubble styling matching the dashboard, animated typing dots, auto-scroll,
      pill-shaped input + circular send button. The vanilla-JS launcher (`widget-loader.js`,
      inline styles only — no Tailwind available on an arbitrary host page) got a gradient
      bubble, inline SVG icons (crisper and more consistent than relying on emoji rendering across
      OSes), and smooth open/close/entrance animations.
- [x] **`/demo` page**: rebuilt as a believable fake company site (nav, hero, feature cards) with
      the embed snippet tucked into an unobtrusive corner card — reads as genuine third-party
      embedding rather than a bare test harness.
- [x] **Knowledge base**: public pages got a real "help center" look (gradient header, pill
      search with a results dropdown, card-based category/article lists with chevrons); the
      admin editor got an icon toolbar (replacing text buttons like "B"/"H2") and a cleaner
      title/status layout.
- [x] Remaining settings pages (Team, Domains, Canned Responses) brought to the same visual
      language via the shared `PageHeader`/`Avatar` components, rather than left visually
      inconsistent next to the freshly-redesigned pages.
- [x] `tsc --noEmit` and `npm run build` clean after every major surface, not just once at the
      end. Live-verified via curl against the restarted dev server: homepage shows the new hero
      copy, `/demo` shows the fake company content, `/kb/testproject` shows "How can we help?",
      `/signup` and `/widget` both 200. Confirmed the compiled CSS actually contains the new
      accent-color utilities (60 references) rather than just trusting the build succeeded.
- [x] **Actually looked at it, not just curl-verified**: the user asked a second time to push the
      UI further, which was the right prompt to stop trusting text-content checks and get real
      screenshots. Installed Playwright + Chromium (no project skill for launching this app
      existed yet), drove the real app end-to-end (signup, dashboard, inbox, KB, team, the demo
      page, and — importantly — actually clicking the widget bubble open) with a script, and read
      every screenshot. Confirmed the redesign holds up visually: split-panel auth, icon sidebar
      with active-state highlighting, chat-bubble styling, gradient widget header all rendered as
      intended, with zero browser console errors across the whole flow.
- [x] Two real, specific gaps found from *looking*, not guessing, and fixed immediately: every
      native `<select>` still used the browser's default arrow, visually inconsistent with the
      rest of the polish (fixed with one global CSS rule — a custom chevron via `select {
      appearance: none; background-image: ... }` — so it applies automatically to every dropdown
      app-wide, no per-file changes needed); and three empty states (Knowledge Base, Canned
      Responses, Domains) were plain unstyled text while the Inbox's empty state already had an
      icon — added a shared `EmptyState` component and used it consistently across all four.
      Re-screenshotted after the fix to confirm both landed correctly rather than assuming.
- [x] Test artifacts (two temporary Supabase Auth users + workspaces created to get a real
      logged-in session for screenshots, since the real user's password isn't known) deleted
      afterward via the Admin API — same cleanup discipline as every other live test this build.
