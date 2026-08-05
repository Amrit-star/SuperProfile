"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Mail, UserPlus } from "lucide-react";
import { Field, inputClass } from "@/components/ui/field";

export default function InviteForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"ADMIN" | "AGENT">("AGENT");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ inviteUrl: string; emailSent: boolean } | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);

    try {
      const res = await fetch("/api/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Failed to invite");

      setResult(body);
      setEmail("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-border-subtle bg-surface p-4">
      <Field label="Email" icon={Mail}>
        <input
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="teammate@example.com"
          className={inputClass(true)}
        />
      </Field>

      <label className="mb-4 block">
        <span className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
          Role
        </span>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as "ADMIN" | "AGENT")}
          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-accent focus:ring-4 focus:ring-accent/10 dark:border-zinc-700 dark:bg-zinc-900"
        >
          <option value="AGENT">Agent</option>
          <option value="ADMIN">Admin</option>
        </select>
      </label>

      <button
        type="submit"
        disabled={loading}
        className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent py-2.5 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover disabled:opacity-50"
      >
        <UserPlus className="h-4 w-4" />
        {loading ? "Sending..." : "Send invite"}
      </button>

      {error && <p className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
      {result && (
        <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
          {result.emailSent ? (
            "Invite email sent."
          ) : (
            <>
              Email not sent yet (Postmark not configured) — share this link manually:{" "}
              <code className="break-all">{result.inviteUrl}</code>
            </>
          )}
        </p>
      )}
    </form>
  );
}
