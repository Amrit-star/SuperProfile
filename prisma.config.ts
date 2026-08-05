import path from "node:path";
import { config as loadEnv } from "dotenv";
import { defineConfig, env } from "prisma/config";

// Plain `dotenv/config` only loads `.env` — it doesn't know about Next.js's
// `.env.local` convention. Load `.env` first, then let `.env.local` override
// it, matching how Next.js itself resolves env files.
loadEnv();
loadEnv({ path: ".env.local", override: true });

export default defineConfig({
  schema: path.join(import.meta.dirname, "prisma", "schema.prisma"),
  migrations: {
    path: path.join(import.meta.dirname, "prisma", "migrations"),
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // This installed Prisma version's config schema has no `directUrl` field —
    // the CLI (migrate/introspect/studio) and the app's runtime client are
    // fully decoupled. So the CLI gets the DIRECT connection here (port 5432,
    // required for migration advisory locks to work through Supabase's
    // pooler); the app itself reads DATABASE_URL (pooled, port 6543)
    // independently in src/lib/prisma.ts.
    url: env("DIRECT_URL"),
  },
});
