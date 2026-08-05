/**
 * Thin wrapper around Vercel's Domains API. Not verified against a real
 * Vercel project (none exists yet — deployment is deferred until local
 * testing is done, per plan) — built from Vercel's documented REST shape.
 * Treat this as "should work, first real call may need small adjustments"
 * rather than "battle-tested," and say so plainly in the README.
 */

const API_BASE = "https://api.vercel.com";

function teamQuery() {
  return process.env.VERCEL_TEAM_ID ? `?teamId=${process.env.VERCEL_TEAM_ID}` : "";
}

function authHeaders() {
  return { Authorization: `Bearer ${process.env.VERCEL_API_TOKEN}`, "Content-Type": "application/json" };
}

export function isVercelConfigured() {
  return Boolean(process.env.VERCEL_API_TOKEN && process.env.VERCEL_PROJECT_ID);
}

export async function addDomainToProject(domain: string) {
  const res = await fetch(
    `${API_BASE}/v10/projects/${process.env.VERCEL_PROJECT_ID}/domains${teamQuery()}`,
    { method: "POST", headers: authHeaders(), body: JSON.stringify({ name: domain }) },
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message ?? `Vercel API error (${res.status})`);
  }
  // Vercel's response includes an id/name and, when relevant, `verification`
  // (an array of {type, domain, value} DNS records to add for ownership
  // verification — separate from the CNAME that actually routes traffic).
  return data as { id?: string; name: string; verification?: { type: string; domain: string; value: string }[] };
}

export async function getDomainConfig(domain: string) {
  const res = await fetch(
    `${API_BASE}/v9/projects/${process.env.VERCEL_PROJECT_ID}/domains/${domain}/config${teamQuery()}`,
    { headers: authHeaders() },
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message ?? `Vercel API error (${res.status})`);
  // `misconfigured: false` means DNS points correctly at Vercel and SSL
  // provisioning (Let's Encrypt) proceeds automatically on their end — no
  // separate "issue a cert" call needed, this is the one thing to poll.
  return data as { misconfigured: boolean };
}

export async function removeDomainFromProject(domain: string) {
  const res = await fetch(
    `${API_BASE}/v9/projects/${process.env.VERCEL_PROJECT_ID}/domains/${domain}${teamQuery()}`,
    { method: "DELETE", headers: authHeaders() },
  );
  if (!res.ok && res.status !== 404) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error?.message ?? `Vercel API error (${res.status})`);
  }
}
