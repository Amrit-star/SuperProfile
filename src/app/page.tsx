import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Globe,
  Mail,
  MessageCircle,
  Sparkles,
  Users,
} from "lucide-react";

const FEATURES = [
  {
    icon: MessageCircle,
    title: "Live chat",
    body: "An embeddable widget with real-time messaging, typing indicators, and presence.",
  },
  {
    icon: Mail,
    title: "Email, threaded",
    body: "Inbound parsing and reply threading, so email feels like part of the same inbox.",
  },
  {
    icon: Sparkles,
    title: "AI summaries",
    body: "Every long conversation gets a concise, always-current summary for the agent.",
  },
  {
    icon: BookOpen,
    title: "Knowledge base",
    body: "Publish help articles and surface them automatically inside the chat widget.",
  },
  {
    icon: Users,
    title: "Team & roles",
    body: "Invite teammates, assign conversations, and keep Admins and Agents scoped correctly.",
  },
  {
    icon: Globe,
    title: "Your own domain",
    body: "Point help.yourcompany.com at your knowledge base — SSL provisions automatically.",
  },
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col bg-white dark:bg-black">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="animate-float-blob absolute -top-32 left-1/2 h-[36rem] w-[36rem] -translate-x-[60%] rounded-full bg-accent/25 blur-3xl" />
          <div
            className="animate-float-blob absolute -top-20 left-1/2 h-[28rem] w-[28rem] -translate-x-[10%] rounded-full bg-violet-400/20 blur-3xl dark:bg-violet-500/20"
            style={{ animationDelay: "-6s" }}
          />
        </div>

        <nav className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
          <span className="text-lg font-semibold tracking-tight text-black dark:text-white">
            Helpdesk
          </span>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm font-medium text-zinc-600 transition-colors hover:text-black dark:text-zinc-400 dark:hover:text-white"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white transition-transform hover:scale-[1.03] dark:bg-white dark:text-black"
            >
              Get started
            </Link>
          </div>
        </nav>

        <div className="mx-auto flex w-full max-w-3xl flex-col items-center px-6 pb-28 pt-16 text-center sm:pt-24">
          <div className="animate-fade-in mb-6 inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-3 py-1 text-xs font-medium text-zinc-600 shadow-sm dark:text-zinc-400">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            AI-powered conversation summaries, built in
          </div>

          <h1
            className="animate-fade-in text-5xl font-bold tracking-tight text-balance text-black sm:text-6xl dark:text-white"
            style={{ animationDelay: "0.05s" }}
          >
            One inbox for every
            <br />
            <span className="bg-gradient-to-r from-accent to-violet-500 bg-clip-text text-transparent">
              customer conversation
            </span>
          </h1>

          <p
            className="animate-fade-in mt-6 max-w-xl text-lg leading-relaxed text-zinc-600 dark:text-zinc-400"
            style={{ animationDelay: "0.1s" }}
          >
            Live chat, email, and a knowledge base — unified into one inbox, with AI summaries so
            no agent has to read a 40-message thread cold.
          </p>

          <div
            className="animate-fade-in mt-9 flex flex-col gap-3 sm:flex-row"
            style={{ animationDelay: "0.15s" }}
          >
            <Link
              href="/signup"
              className="group shadow-glow inline-flex items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-all hover:bg-accent-hover hover:scale-[1.02]"
            >
              Create your workspace
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/demo"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-border-subtle bg-surface px-6 py-3 text-sm font-semibold text-black transition-colors hover:bg-surface-muted dark:text-white"
            >
              See the live chat widget
            </Link>
          </div>
        </div>
      </section>

      {/* Feature grid */}
      <section className="mx-auto w-full max-w-6xl px-6 pb-28">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <div
              key={title}
              className="group rounded-2xl border border-border-subtle bg-surface p-6 transition-all hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent-soft-foreground transition-transform group-hover:scale-110">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mb-1.5 font-semibold text-black dark:text-white">{title}</h3>
              <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
