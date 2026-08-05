"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Building2, Lock, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import AuthShell from "@/components/auth-shell";
import { Field, inputClass } from "@/components/ui/field";

export default function SignupPage() {
  const router = useRouter();
  const [workspaceName, setWorkspaceName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { data, error: signUpError } = await supabase.auth.signUp({ email, password });
      if (signUpError) throw new Error(signUpError.message);

      if (!data.session) {
        setError(
          "Account created, but no session was returned — email confirmation is likely still " +
            "enabled on this Supabase project. Disable \"Confirm email\" under Authentication > " +
            "Providers > Email for frictionless signup, then try again.",
        );
        return;
      }

      const res = await fetch("/api/workspaces/bootstrap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceName }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Failed to create workspace");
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
    <AuthShell title="Create your workspace" subtitle="Free to start — no credit card needed.">
      <form onSubmit={handleSubmit}>
        <Field label="Workspace name" icon={Building2}>
          <input
            required
            value={workspaceName}
            onChange={(e) => setWorkspaceName(e.target.value)}
            className={inputClass(true)}
            placeholder="Acme Inc"
          />
        </Field>

        <Field label="Email" icon={Mail}>
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass(true)}
            placeholder="you@example.com"
          />
        </Field>

        <Field label="Password" icon={Lock}>
          <input
            required
            type="password"
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass(true)}
            placeholder="At least 8 characters"
          />
        </Field>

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
          {loading ? "Creating..." : "Create workspace"}
        </button>

        <p className="mt-5 text-center text-sm text-zinc-600 dark:text-zinc-400">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-accent hover:text-accent-hover">
            Log in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
