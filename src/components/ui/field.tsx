import type { LucideIcon } from "lucide-react";

export function Field({
  label,
  icon: Icon,
  children,
}: {
  label: string;
  icon?: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <label className="mb-4 block">
      <span className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
        {label}
      </span>
      <div className="relative">
        {Icon && (
          <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        )}
        {children}
      </div>
    </label>
  );
}

export const inputClass = (hasIcon?: boolean) =>
  `w-full rounded-lg border border-zinc-300 bg-white ${hasIcon ? "pl-9" : "pl-3"} pr-3 py-2.5 text-sm text-black transition-shadow outline-none placeholder:text-zinc-400 focus:border-accent focus:ring-4 focus:ring-accent/10 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white`;
