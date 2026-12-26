import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { AuditLog } from "@/types/database";
import { AuditHistoryView } from "@/components/master/audit-history-view";

export default async function MasterHistoryPage() {
  await requireRole("master_admin");
  const supabase = await createClient();

  const { data: logs } = await supabase
    .from("audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  return <AuditHistoryView logs={(logs ?? []) as AuditLog[]} />;
}
