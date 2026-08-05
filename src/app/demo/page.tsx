import Script from "next/script";
import { BarChart3, Boxes, ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";

// Live chat bubble demo page: stands in for "any website" the widget gets
// installed on — styled as a believable fake company site so the embed
// feels real, not like a bare test harness. Pass ?workspaceId=... to point
// it at a specific workspace, or it falls back to the first one that exists.
export default async function DemoPage({
  searchParams,
}: {
  searchParams: Promise<{ workspaceId?: string }>;
}) {
  const params = await searchParams;
  const workspace = params.workspaceId
    ? await prisma.workspace.findUnique({ where: { id: params.workspaceId } })
    : await prisma.workspace.findFirst({ orderBy: { createdAt: "asc" } });

  return (
    <div className="min-h-full bg-white dark:bg-zinc-950">
      <nav className="flex items-center justify-between border-b border-border-subtle px-8 py-5">
        <span className="flex items-center gap-2 text-lg font-bold tracking-tight text-black dark:text-white">
          <Boxes className="h-5 w-5" />
          Acme Analytics
        </span>
        <div className="hidden gap-6 text-sm text-zinc-600 sm:flex dark:text-zinc-400">
          <span>Product</span>
          <span>Pricing</span>
          <span>Docs</span>
        </div>
        <button className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white dark:bg-white dark:text-black">
          Sign in
        </button>
      </nav>

      <section className="mx-auto max-w-3xl px-8 py-24 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-black sm:text-5xl dark:text-white">
          Analytics that your whole team actually uses
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-zinc-600 dark:text-zinc-400">
          Real-time dashboards, no SQL required. This page is a stand-in for an arbitrary customer
          website — the chat bubble in the bottom-right is installed with one script tag.
        </p>
      </section>

      <section className="mx-auto grid max-w-4xl grid-cols-1 gap-4 px-8 pb-24 sm:grid-cols-3">
        {[
          { icon: BarChart3, title: "Live dashboards", body: "Metrics that update as your data does." },
          { icon: ShieldCheck, title: "SOC 2 compliant", body: "Enterprise-grade security, by default." },
          { icon: Boxes, title: "50+ integrations", body: "Plug into the tools you already use." },
        ].map(({ icon: Icon, title, body }) => (
          <div key={title} className="rounded-2xl border border-border-subtle p-6">
            <Icon className="mb-3 h-5 w-5 text-accent" />
            <h3 className="mb-1 font-semibold text-black dark:text-white">{title}</h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">{body}</p>
          </div>
        ))}
      </section>

      {workspace ? (
        <div className="fixed bottom-6 left-6 z-10 max-w-xs rounded-xl border border-border-subtle bg-surface p-4 text-xs shadow-lg">
          <p className="mb-2 font-semibold text-zinc-500 dark:text-zinc-400">
            Installed with one script tag:
          </p>
          <pre className="overflow-x-auto rounded-lg bg-surface-muted p-2.5 text-[11px] text-zinc-700 dark:text-zinc-300">
            {`<script src="${process.env.NEXT_PUBLIC_APP_URL}/widget-loader.js"\n  data-workspace-id="${workspace.id}">\n</script>`}
          </pre>
          <Script
            src="/widget-loader.js"
            data-workspace-id={workspace.id}
            strategy="afterInteractive"
          />
        </div>
      ) : (
        <p className="fixed bottom-6 left-6 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          No workspace exists yet — sign up in the app first.
        </p>
      )}
    </div>
  );
}
