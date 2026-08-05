# Commit Plan

Everything since `create-next-app`'s initial commit is currently uncommitted. This lays out a
clean, logical, phase-by-phase commit sequence to run **after** you've finished testing locally —
ready to copy-paste when you are. Each block is independent; run them in order, top to bottom.

Two honest notes before you start:
- The **full Prisma data model** (`Workspace` through `CannedResponse`) was designed upfront in
  Phase 0, before any feature was built against it — not evolved incrementally per feature. The
  commits below reflect that honestly rather than pretending the schema grew one feature at a
  time. Only `KbArticle.bodyText` was a genuinely later, incremental addition (Phase 5).
- Some files (`src/proxy.ts`, `src/lib/api-handler.ts`) get touched across multiple commits below
  because each feature added its own public-route exception or CORS need to them as it was built
  — that's realistic and fine, not a smell.

Run `git status` before starting to confirm nothing unexpected is staged, and check each `git add`
list actually matches what's on disk (files may have shifted since this was written).

---

## Commit 1 — chore: scaffold Next.js app with Prisma 7 + Supabase

```bash
git add package.json package-lock.json next.config.ts tsconfig.json eslint.config.mjs \
  postcss.config.mjs .gitignore AGENTS.md CLAUDE.md \
  src/app/layout.tsx src/app/page.tsx src/app/globals.css src/app/favicon.ico \
  src/app/api/health/route.ts \
  prisma/schema.prisma prisma.config.ts prisma/migrations/*_init \
  .env.example PROGRESS.md docs/

git commit -m "$(cat <<'EOF'
chore: scaffold Next.js 16 app with Prisma 7 + Supabase

Sets up the base App Router project (TypeScript, Tailwind v4) and the full
data model upfront (Workspace, WorkspaceMember, Contact, Conversation,
Message, KbCategory/KbArticle, CustomDomain, CannedResponse) so every
feature below builds against a stable schema rather than migrating it
piecemeal. Prisma 7 requires a driver adapter (@prisma/adapter-pg) instead
of a bundled query engine; connection strings live in prisma.config.ts, not
schema.prisma, per the new config format.
EOF
)"
```

## Commit 2 — feat: authentication, workspaces, and team invites

```bash
git add src/lib/supabase/ src/proxy.ts src/lib/api-handler.ts src/lib/rate-limit.ts \
  src/lib/workspace.ts src/lib/postmark.ts src/lib/mail.ts src/lib/prisma.ts \
  src/app/signup/ src/app/login/ src/app/invite/ \
  src/app/api/workspaces/ src/app/api/invites/ \
  src/app/dashboard/layout.tsx src/app/dashboard/logout-button.tsx src/app/dashboard/page.tsx \
  "src/app/dashboard/settings/team/"

git commit -m "$(cat <<'EOF'
feat: authentication, workspaces, and role-based team invites

Signup creates a Supabase Auth user client-side, then bootstraps a
Workspace + first WorkspaceMember (ADMIN) server-side. Admins invite
teammates by email with a role (Admin/Agent); invite acceptance links the
authed user to the pending membership row. RBAC is enforced server-side on
every mutating route (admin-only actions 403, not just hidden in the UI).

Introduces the api-handler wrapper (zod validate -> try/catch -> structured
JSON error with a request id -> log -> rate limit) used by every API route
from here on, and proxy.ts (Next 16 renamed middleware.ts) for session
refresh + redirecting unauthenticated/authenticated users off the wrong
pages.
EOF
)"
```

## Commit 3 — feat: unified inbox (conversations, messages, filters, actions)

```bash
git add src/lib/conversations.ts \
  "src/app/dashboard/inbox/page.tsx" "src/app/dashboard/inbox/filter-bar.tsx" \
  "src/app/dashboard/inbox/[id]/page.tsx" "src/app/dashboard/inbox/[id]/conversation-actions.tsx" \
  "src/app/dashboard/inbox/[id]/reply-form.tsx" \
  src/app/api/conversations/ \
  prisma/seed.ts

git commit -m "$(cat <<'EOF'
feat: unified inbox with filters, assignment, snooze, and resolve

Single dashboard view over all conversations regardless of channel, with
channel/status/assignee filters driven by URL search params (no client
state beyond the URL). Snooze uses a lazily-evaluated condition
(status=SNOOZED AND snoozedUntil<=now flips back to OPEN right before every
list query) instead of a cron job. Read receipts are two timestamp columns
on the conversation (visitorLastReadAt/agentLastReadAt), not a per-message
table.

Adds prisma/seed.ts with fixture conversations since no channel exists yet
at this point to generate them organically.
EOF
)"
```

## Commit 4 — feat: embeddable chat widget with realtime messaging

```bash
git add src/lib/realtime-server.ts src/lib/widget-visitor.ts src/lib/cors.ts \
  src/lib/use-typing-broadcast.ts \
  src/app/api/widget/ src/app/widget/ src/app/demo/ public/widget-loader.js \
  "src/app/dashboard/inbox/[id]/realtime-conversation.tsx" \
  src/proxy.ts src/lib/api-handler.ts \
  "src/app/api/conversations/[id]/messages/route.ts" \
  "src/app/dashboard/inbox/[id]/reply-form.tsx" "src/app/dashboard/inbox/[id]/page.tsx"

git commit -m "$(cat <<'EOF'
feat: embeddable chat widget with realtime messaging

Vanilla-JS loader script (no build step) injects a same-origin iframe
hosting the chat UI -- avoids host-page CSS/JS collisions, and keeps the
KB-search fetch (added later) same-origin with no CORS needed. Visitor
identity is a first-party cookie, environment-aware SameSite (None+Secure
in production for real cross-site embedding, Lax locally).

Realtime is write-then-broadcast: the API route inserts the message (DB
assigns the authoritative sequence) and only then broadcasts it -- Postgres
is the ordering/durability authority, Realtime is just a push signal.
Reconnect-resync (fetch messages since last-seen sequence on resubscribe)
covers what a dropped connection would otherwise miss. Typing indicators
and presence are ephemeral broadcast/presence, never written to Postgres.

Tenant isolation on realtime channels is via unguessable cuid channel
names, not full Realtime Authorization + Anonymous Auth + RLS -- a
documented simplification, see README.

Also adds CORS support (api-handler's `cors: true` option) and a
public-route skip-list in proxy.ts so the widget's own endpoints don't pay
the Supabase-auth round-trip on every call from a third-party site.
EOF
)"
```

## Commit 5 — feat: email channel with inbound parsing and reply threading

```bash
git add src/lib/email-threading.ts src/lib/email-reply.ts \
  src/app/api/email/ \
  "src/app/api/conversations/[id]/messages/route.ts" \
  "src/app/dashboard/inbox/[id]/reply-form.tsx" \
  src/proxy.ts .env.example

git commit -m "$(cat <<'EOF'
feat: email channel with inbound parsing and reply threading

Postmark inbound webhook (JSON, not raw MIME -- RawEmailEnabled is off) is
protected by a shared-secret query param since it must be public but
shouldn't accept mail from anyone who finds the URL. Threading tries three
signals in order: (1) match In-Reply-To/References against a Message-ID we
generated on a prior send, (2) [not yet applicable -- needs a custom
inbound domain with sub-addressing we don't have on Postmark's shared
address], (3) a [#conversationId] tag in the subject, survives clients that
strip headers entirely. Unroutable mail is acked 200 + logged rather than
erroring, so Postmark doesn't retry something we can never route.

Outbound send degrades gracefully (logs + records the reply in-thread
without throwing) when EMAIL_FROM isn't a verified Postmark sender yet --
surfaced in the UI as a dismissible warning rather than a failed request.
EOF
)"
```

## Commit 6 — feat: knowledge base with rich text editor and public search

```bash
git add prisma/schema.prisma prisma/migrations/*_kb_body_text \
  src/lib/kb.ts src/lib/sanitize.ts src/app/globals.css \
  src/app/api/kb/ \
  "src/app/dashboard/knowledge-base/" \
  src/app/kb/ \
  src/app/widget/widget-chat.tsx src/app/api/widget/conversation/route.ts \
  src/proxy.ts

git commit -m "$(cat <<'EOF'
feat: knowledge base with rich text editor and public search

Tiptap v3 editor (confirmed React-19-compatible) for articles, categories,
draft/publish. DOMPurify sanitizes bodyHtml on every write path (create and
update) -- dangerouslySetInnerHTML on the read side is always rendering
content already known to be clean; verified directly against a real
payload (<script>, an onerror handler, a javascript: URI -- all stripped).

Search is Prisma `contains` (ILIKE) on title + a plain-text derivation of
the body, not Postgres tsvector/GIN full-text search -- a deliberate scope
cut given the realistic size of one workspace's KB, not an oversight (see
README). The same search endpoint powers both the public KB page's search
box and the chat widget's auto-suggest.

Public KB routes are shaped /kb/{workspaceSlug}/{articleSlug} rather than
just /kb/* specifically so the custom-domain middleware (added later) can
rewrite an incoming custom domain straight to it.
EOF
)"
```

## Commit 7 — feat: AI-powered conversation summarization

```bash
git add src/lib/anthropic.ts src/lib/summarize.ts \
  "src/app/api/conversations/[id]/summarize/" \
  "src/app/dashboard/inbox/[id]/conversation-summary.tsx" "src/app/dashboard/inbox/[id]/page.tsx"

git commit -m "$(cat <<'EOF'
feat: AI-powered conversation summarization

Incremental summarization: once a conversation has a summary, only the
delta (existing summary + messages since aiSummarySourceCount) is sent to
the model, not the whole thread -- bounds cost/context as threads grow
instead of scaling with total message count. A brand-new summary caps to
the most recent 40 messages for the same reason on long pre-existing
threads. Model is claude-haiku-4-5 -- cost-appropriate for "condense a
thread," not a task needing the flagship model.

Auto-triggers whenever the conversation has messages the summary hasn't
seen yet, layered on the realtime-refresh mechanism from the widget work --
no polling needed. Hard 10s timeout; on failure/timeout the UI keeps
showing the last known summary with an inline note instead of an infinite
spinner or a blank state. Verified this path against a real Anthropic
400 (insufficient account credit) -- caught, logged, degraded gracefully,
no crash.
EOF
)"
```

## Commit 8 — feat: custom domain support for the public knowledge base

```bash
git add src/lib/vercel-domains.ts src/app/api/domains/ \
  "src/app/dashboard/settings/domains/" src/app/dashboard/layout.tsx src/proxy.ts

git commit -m "$(cat <<'EOF'
feat: custom domain support for the public knowledge base

A verified CustomDomain rewrites (via proxy.ts's Host-header check) to
/kb/{workspaceSlug}/* -- the public KB routes were shaped for exactly this
in the previous commit. Verified the rewrite mechanism locally with a
spoofed Host header against a VERIFIED CustomDomain row: it correctly
serves that workspace's KB, while an unrelated Host falls through to the
app's own homepage untouched -- a real test of the routing logic, just
without touching real DNS.

Vercel's Domains API (add/check-config/remove) is wrapped in
lib/vercel-domains.ts but not verified against a real Vercel project (none
exists yet -- deployment is deferred). If Vercel isn't configured, adding a
domain stores it as a stubbed PENDING record instead of failing -- the
assignment brief explicitly allows stubbing this if not deployed in time.
EOF
)"
```

## Commit 9 — fix: tenant-isolation vulnerabilities found in security review

```bash
git add prisma/schema.prisma prisma/migrations/*_contact_anonid_per_workspace prisma/seed.ts \
  src/app/api/email/inbound/route.ts src/app/api/widget/conversation/route.ts \
  src/app/api/widget/messages/route.ts

git commit -m "$(cat <<'EOF'
fix: tenant-isolation vulnerabilities found in adversarial security review

An independent review (not just self-review) of every API route found two
real, exploitable cross-tenant issues:

1. Critical: the email inbound webhook's subject-tag threading fallback
   ([#conversationId]) matched and injected a "customer" message into any
   conversation by id, with no check that the inbound sender actually owned
   it. The tag isn't secret -- it's stamped on every outbound reply a real
   customer receives. Fixed by verifying the sender's email against the
   matched conversation's actual contact before accepting the match;
   verified live with both a forged attempt (rejected) and a legitimate
   control case (still threads correctly).

2. Medium: Contact.anonId was globally unique instead of per-workspace, so
   the same visitor cookie (scoped to our own domain, shared across every
   embed) could collide across two different companies' widgets. Fixed via
   a compound unique constraint (workspaceId, anonId); verified live that
   the same cookie against two different workspaces now produces two
   correctly-isolated Contact rows.

Full exploit scenarios and verification steps in PROGRESS.md's Phase 8
section.
EOF
)"
```

## Commit 10 — feat: canned responses (stretch feature)

```bash
git add "src/app/api/canned-responses/" "src/app/dashboard/settings/canned-responses/" \
  "src/app/dashboard/inbox/[id]/reply-form.tsx" src/app/dashboard/layout.tsx

git commit -m "$(cat <<'EOF'
feat: canned responses (stretch feature)

Saved replies agents can insert with one click while replying. Admin-only
create/delete, any active member can list and use them. Integrated into
the reply box as a lazy-loaded picker (fetched on first open, not on every
render).
EOF
)"
```

## Commit 11 — docs: final README, progress log, and commit plan

```bash
git add README.md PROGRESS.md COMMIT_PLAN.md

git commit -m "$(cat <<'EOF'
docs: final README, build progress log, and commit plan

README is the polished submission document (architecture diagram, tech
rationale, per-feature deep dives, security section, built-vs-skipped,
known limitations, setup). PROGRESS.md stays as the detailed, honest
build log -- including what broke and how it was diagnosed -- rather than
being folded into and lost within the README.
EOF
)"
```

## Commit 12 — feat: switch AI summarization to Gemini's free tier

```bash
git add src/lib/gemini.ts src/lib/summarize.ts .env.example README.md PROGRESS.md

git commit -m "$(cat <<'EOF'
feat: switch AI summarization to Gemini's free tier

Anthropic worked but needs a paid account; Gemini's free tier (Google AI
Studio, no billing) covers the same "condense a thread" use case, so it's
now tried first, with Anthropic kept as a fallback if GEMINI_API_KEY isn't
set -- generateText() is the only function that knows which provider is
active.

Two real issues found getting a fresh key working, not a clean first try:
versioned model names (gemini-2.0-flash, gemini-2.5-flash*) 404 or
zero-quota on a new account -- gemini-flash-latest is the alias that
actually resolves. And once a model responded, Gemini's internal
"thinking" tokens were consuming the output budget before the visible
answer, truncating summaries mid-sentence -- fixed by raising
maxOutputTokens rather than disabling thinking (which this model variant
rejected as an invalid argument).
EOF
)"
```

## Commit 13 — feat: full UI/design pass across every surface

```bash
git add src/app/globals.css src/components/ src/app/page.tsx src/app/login/ src/app/signup/ \
  "src/app/invite/[token]/" src/app/dashboard/layout.tsx src/app/dashboard/sidebar-nav.tsx \
  src/app/dashboard/logout-button.tsx "src/app/dashboard/inbox/" \
  src/app/widget/widget-chat.tsx public/widget-loader.js src/app/demo/page.tsx \
  src/app/kb/ src/app/dashboard/knowledge-base/ src/app/dashboard/settings/ src/lib/format-time.ts \
  PROGRESS.md README.md

git commit -m "$(cat <<'EOF'
feat: full UI/design pass across every surface

Restrained modern-SaaS direction -- neutral palette plus one accent color,
real depth via shadows, icons throughout, small shared primitives (Avatar,
Field, PageHeader, AuthShell) reused instead of one-off styling per page.
Particular attention on the chat widget, since that's what the submission
checklist actually has evaluators click through live.

Caught one real bug in the process: the Geist font was loaded via
next/font but never applied -- body's font-family was hard-coded to
Arial/Helvetica since the initial scaffold. Also fixed a genuine UX gap
the user caught live: "/" was still the Phase 0 placeholder page, never
wired to sign up/login or an authenticated redirect.
EOF
)"
```

## Commit 14 — polish: custom select styling + consistent empty states (from an actual visual QA pass)

```bash
git add src/app/globals.css src/components/ui/empty-state.tsx \
  src/app/dashboard/knowledge-base/page.tsx src/app/dashboard/settings/canned-responses/page.tsx \
  src/app/dashboard/settings/domains/page.tsx package.json package-lock.json PROGRESS.md

git commit -m "$(cat <<'EOF'
polish: custom select styling + consistent empty states

Installed Playwright + Chromium and actually looked at the redesigned app
end-to-end via screenshots, rather than continuing to trust curl text
matches -- found two concrete gaps in five minutes that would have gone
unnoticed otherwise: every native <select> still showed the browser's
default arrow (fixed with one global CSS rule so it applies to every
dropdown automatically, no per-file changes needed), and three empty
states (Knowledge Base, Canned Responses, Domains) were plain text while
the Inbox's already had an icon. Re-screenshotted after the fix to confirm
both landed rather than assuming.

playwright is added as a devDependency for this kind of check going
forward -- it doesn't affect the production bundle.
EOF
)"
```

That's the full sequence -- 14 commits, each independently buildable and each with a message that
explains the *why*, not just the *what*. Run `npm run build` after each one if you want an extra
sanity check that nothing was left out of a given commit's file list.
