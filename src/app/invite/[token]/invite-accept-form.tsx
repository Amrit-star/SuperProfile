"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Field, inputClass } from "@/components/ui/field";

export default function InviteAcceptForm({
  token,
  email,
}: {
  token: string;
  email: string;
  workspaceName: string;
  role: string;
}) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [hasAccount, setHasAccount] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { data, error: authError } = hasAccount
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });
      if (authError) throw new Error(authError.message);
      if (!data.session) {
        throw new Error(
          "No session was returned after sign up — email confirmation may still be enabled " +
            "on this Supabase project.",
        );
      }

      const res = await fetch("/api/invites/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Failed to accept invite");
      }

      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <p className="mb-4 rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent-soft-foreground">
        Signing in as <strong>{email}</strong>
      </p>

      <Field label="Password" icon={Lock}>
        <input
          required
          type="password"
          minLength={hasAccount ? undefined : 8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputClass(true)}
          placeholder={hasAccount ? "Your password" : "Choose a password (min 8 characters)"}
        />
      </Field>

      <label className="mb-5 flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
        <input
          type="checkbox"
          checked={hasAccount}
          onChange={(e) => setHasAccount(e.target.checked)}
          className="h-4 w-4 rounded border-zinc-300 text-accent focus:ring-accent"
        />
        I already have a Helpdesk account
      </label>

      {error && (
        <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-accent py-2.5 text-sm font-semibold text-accent-foreground transition-all hover:bg-accent-hover hover:shadow-glow disabled:opacity-50"
      >
        {loading ? "Joining..." : "Accept invite"}
      </button>
    </form>
  );
}
