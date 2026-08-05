"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";

type Member = { id: string; email: string };

export default function FilterBar({
  filters,
  members,
}: {
  filters: { status: string; channel: string; assignee: string };
  members: Member[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function setParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set(key, value);
    router.push(`${pathname}?${params.toString()}`);
  }

  const selectClass =
    "rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5 text-sm text-zinc-700 outline-none transition-colors focus:border-accent dark:text-zinc-300";

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <div className="flex gap-0.5 rounded-lg bg-surface-muted p-1">
        {(["OPEN", "SNOOZED", "RESOLVED", "ALL"] as const).map((status) => (
          <button
            key={status}
            onClick={() => setParam("status", status)}
            className={`rounded-md px-3 py-1.5 font-medium transition-all ${
              filters.status === status
                ? "bg-surface text-black shadow-sm dark:text-white"
                : "text-zinc-500 hover:text-black dark:hover:text-white"
            }`}
          >
            {status[0] + status.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      <select
        value={filters.channel}
        onChange={(e) => setParam("channel", e.target.value)}
        className={selectClass}
      >
        <option value="ALL">All channels</option>
        <option value="CHAT">Chat</option>
        <option value="EMAIL">Email</option>
      </select>

      <select
        value={filters.assignee}
        onChange={(e) => setParam("assignee", e.target.value)}
        className={selectClass}
      >
        <option value="ALL">All assignees</option>
        <option value="UNASSIGNED">Unassigned</option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.email}
          </option>
        ))}
      </select>
    </div>
  );
}
