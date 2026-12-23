import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { MASTER_NAV } from "@/lib/navigation";
import type { AuditLog } from "@/types/database";
import { AppShell } from "@/components/app-shell";
import { AuditHistoryView } from "@/components/master/audit-history-view";

export default async function MasterHistoryPage() {
  const profile = await requireRole("master_admin");
  const supabase = await createClient();

  const { data: logs } = await supabase
    .from("audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <AppShell profile={profile} navItems={MASTER_NAV}>
      <AuditHistoryView logs={(logs ?? []) as AuditLog[]} />
    </AppShell>
  );
}
