import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { MASTER_NAV } from "@/lib/navigation";
import type { Profile } from "@/types/database";
import { AppShell } from "@/components/app-shell";
import { UsersManager } from "@/components/master/users-manager";

export default async function MasterUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; action?: string }>;
}) {
  const profile = await requireRole("master_admin");
  const supabase = await createClient();
  const params = await searchParams;

  const [usersRes, classesRes, ctRes, csRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase.from("classes").select("id, name"),
    supabase.from("class_teachers").select("teacher_id, class_id"),
    supabase.from("class_students").select("student_id, class_id"),
  ]);

  const classNameMap = new Map(
    (classesRes.data ?? []).map((c) => [c.id, c.name])
  );

  const userClassesMap: Record<string, string[]> = {};
  for (const row of ctRes.data ?? []) {
    const cname = classNameMap.get(row.class_id);
    if (!cname) continue;
    userClassesMap[row.teacher_id] = [
      ...(userClassesMap[row.teacher_id] ?? []),
      cname,
    ];
  }
  for (const row of csRes.data ?? []) {
    const cname = classNameMap.get(row.class_id);
    if (!cname) continue;
    userClassesMap[row.student_id] = [
      ...(userClassesMap[row.student_id] ?? []),
      cname,
    ];
  }

  return (
    <AppShell profile={profile} navItems={MASTER_NAV}>
      <UsersManager
        initialUsers={(usersRes.data ?? []) as Profile[]}
        currentAdminId={profile.id}
        userClassesMap={userClassesMap}
        initialTab={params.tab}
        initialAction={params.action}
      />
    </AppShell>
  );
}
