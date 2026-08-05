"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Globe, Plus } from "lucide-react";

export default function DomainForm() {
  const router = useRouter();
  const [domain, setDomain] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<{ cnameTarget: string; vercelConfigured: boolean } | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSaving(true);
    try {
      const res = await fetch("/api/domains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to add domain");
      setInfo({ cnameTarget: data.cnameTarget, vercelConfigured: data.vercelConfigured });
      setDomain("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-md rounded-xl border border-border-subtle bg-surface p-4">
      <form onSubmit={handleSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="help.yourdomain.com"
            className="w-full rounded-lg border border-zinc-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-accent focus:ring-4 focus:ring-accent/10 dark:border-zinc-700 dark:bg-zinc-900"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="flex shrink-0 items-center gap-1.5 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          Add
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
      {info && (
        <div className="mt-3 rounded-lg bg-surface-muted p-3 text-sm">
          <p className="text-zinc-700 dark:text-zinc-300">
            Add a <strong>CNAME</strong> record at your DNS provider pointing this domain to:
          </p>
          <code className="mt-1.5 block rounded-md bg-surface px-2 py-1.5 text-xs">
            {info.cnameTarget}
          </code>
          {!info.vercelConfigured && (
            <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
              Not connected to Vercel yet (no deployment/API token configured) — this domain is
              stubbed for now. SSL provisions automatically via Vercel/Let&apos;s Encrypt once
              connected and the CNAME is verified.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
