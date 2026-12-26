import { requireRole } from "@/lib/auth";
import { TEACHER_NAV } from "@/lib/navigation";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireRole("teacher");

  return (
    <AppShell profile={profile} navItems={TEACHER_NAV}>
      {children}
    </AppShell>
  );
}
