import { requireMember } from "@/lib/workspace";
import LogoutButton from "./logout-button";
import SidebarNav from "./sidebar-nav";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const member = await requireMember();
  const initial = member.workspace.name.charAt(0).toUpperCase();

  return (
    <div className="flex flex-1">
      <aside className="flex w-64 shrink-0 flex-col border-r border-border-subtle bg-surface p-3">
        <div className="mb-6 flex items-center gap-3 px-1.5 py-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-accent to-violet-600 text-sm font-semibold text-white">
            {initial}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-black dark:text-white">
              {member.workspace.name}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {member.role === "ADMIN" ? "Admin" : "Agent"}
            </p>
          </div>
        </div>

        <SidebarNav />

        <div className="mt-2 border-t border-border-subtle pt-2">
          <LogoutButton />
        </div>
      </aside>

      <main className="flex-1 bg-zinc-50 dark:bg-black">{children}</main>
    </div>
  );
}
