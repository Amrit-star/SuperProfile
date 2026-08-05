import Link from "next/link";
import { MessageCircle, Sparkles, Zap } from "lucide-react";

const POINTS = [
  { icon: MessageCircle, text: "Live chat, email, and knowledge base in one inbox" },
  { icon: Sparkles, text: "AI summaries so no thread has to be read cold" },
  { icon: Zap, text: "Set up your workspace in under a minute" },
];

export default function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1">
      <div className="relative hidden w-[40%] flex-col justify-between overflow-hidden bg-black p-10 text-white lg:flex">
        <div className="pointer-events-none absolute inset-0">
          <div className="animate-float-blob absolute -left-24 -top-24 h-96 w-96 rounded-full bg-accent/40 blur-3xl" />
          <div
            className="animate-float-blob absolute bottom-0 right-0 h-96 w-96 rounded-full bg-violet-600/30 blur-3xl"
            style={{ animationDelay: "-7s" }}
          />
        </div>

        <Link href="/" className="relative text-lg font-semibold tracking-tight">
          Helpdesk
        </Link>

        <div className="relative">
          <p className="mb-8 text-3xl font-semibold leading-tight tracking-tight text-balance">
            The whole conversation, in one place.
          </p>
          <ul className="space-y-4">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-sm text-zinc-300">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10">
                  <Icon className="h-3.5 w-3.5 text-white" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-zinc-500">Built for the SuperProfile take-home.</p>
      </div>

      <div className="flex flex-1 items-center justify-center bg-zinc-50 px-4 py-12 dark:bg-black">
        <div className="animate-fade-in-scale w-full max-w-sm">
          <div className="mb-8 text-center lg:text-left">
            <h1 className="text-2xl font-bold tracking-tight text-black dark:text-white">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">{subtitle}</p>
          </div>
          <div className="rounded-2xl border border-border-subtle bg-surface p-7 shadow-lg">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
