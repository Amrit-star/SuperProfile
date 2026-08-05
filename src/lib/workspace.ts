import { redirect } from "next/navigation";
import { ApiError } from "./api-handler";
import { prisma } from "./prisma";
import { createClient } from "./supabase/server";

export function slugify(input: string) {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "workspace"
  );
}

/** Redirects to /login if unauthenticated, to /signup if authenticated but has no workspace yet. */
export async function requireMember() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/login");

  const member = await prisma.workspaceMember.findFirst({
    where: { userId: claims.sub as string, status: "ACTIVE" },
    include: { workspace: true },
  });
  if (!member) redirect("/signup");

  return member;
}

export async function requireAdmin() {
  const member = await requireMember();
  if (member.role !== "ADMIN") {
    throw new Error("forbidden: admin role required");
  }
  return member;
}

/** API-route variant: throws ApiError (401/403) instead of redirecting, since
 * redirect() only works inside Server Component render / Server Actions. */
export async function requireActiveMemberApi() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) throw new ApiError(401, "unauthenticated");

  const member = await prisma.workspaceMember.findFirst({
    where: { userId: claims.sub as string, status: "ACTIVE" },
    include: { workspace: true },
  });
  if (!member) throw new ApiError(403, "no_workspace_membership");
  return member;
}

export async function requireAdminApi() {
  const member = await requireActiveMemberApi();
  if (member.role !== "ADMIN") throw new ApiError(403, "admin_role_required");
  return member;
}
