"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Globe, Inbox, Users, Zap } from "lucide-react";

const NAV = [
  { href: "/dashboard/inbox", label: "Inbox", icon: Inbox },
  { href: "/dashboard/knowledge-base", label: "Knowledge Base", icon: BookOpen },
  { href: "/dashboard/settings/team", label: "Team", icon: Users },
  { href: "/dashboard/settings/domains", label: "Domains", icon: Globe },
  { href: "/dashboard/settings/canned-responses", label: "Canned Responses", icon: Zap },
];

export default function SidebarNav() {
  const pathname = usePathname();

  return (
    <nav className="flex flex-1 flex-col gap-0.5 text-sm">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = pathname?.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`group flex items-center gap-2.5 rounded-lg px-2.5 py-2 font-medium transition-colors ${
              active
                ? "bg-accent-soft text-accent-soft-foreground"
                : "text-zinc-600 hover:bg-surface-muted hover:text-black dark:text-zinc-400 dark:hover:text-white"
            }`}
          >
            <Icon
              className={`h-4 w-4 shrink-0 ${active ? "text-accent-soft-foreground" : "text-zinc-400 group-hover:text-zinc-600 dark:group-hover:text-zinc-300"}`}
            />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
