-- Contact.anonId was globally unique; a browser chatting with two different
-- workspaces' embedded widgets shares the same cookie-issued anonId across
-- both, which must resolve to two separate Contact rows (one per
-- workspace), never the same row reused cross-tenant. Fixed as a security
-- finding (see PROGRESS.md Phase 8).
DROP INDEX IF EXISTS "contacts_anonId_key";
DROP INDEX IF EXISTS "contacts_workspaceId_idx";

CREATE UNIQUE INDEX "contacts_workspaceId_anonId_key" ON "contacts"("workspaceId", "anonId");
