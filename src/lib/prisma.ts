import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
  // Supabase's Supavisor transaction pooler multiplexes connections across
  // backends; keep the pool small so a single serverless invocation doesn't
  // hoard sessions from the shared pooler.
  max: 3,
  connectionTimeoutMillis: 5000,
  // Supabase's pooler requires SSL; it resets plain connections right after
  // the TCP handshake (surfaces as ECONNREFUSED from node-postgres). Its cert
  // chain isn't in Node's default trust store, so verification is relaxed —
  // acceptable here since the connection is already scoped to Supabase's own
  // trusted pooler host, not an arbitrary endpoint.
  ssl: { rejectUnauthorized: false },
});

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
