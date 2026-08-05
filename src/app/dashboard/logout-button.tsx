"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LogoutButton() {
  const router = useRouter();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <button
      onClick={handleLogout}
      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-surface-muted hover:text-black dark:text-zinc-400 dark:hover:text-white"
    >
      <LogOut className="h-4 w-4" />
      Log out
    </button>
  );
}
