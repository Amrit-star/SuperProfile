import { redirect } from "next/navigation";

export default function DashboardIndexPage() {
  // Inbox lands in Phase 2 — for now the dashboard root just forwards there.
  redirect("/dashboard/inbox");
}
