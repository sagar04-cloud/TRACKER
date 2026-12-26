import { requireRole } from "@/lib/auth";
import { STUDENT_NAV } from "@/lib/navigation";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireRole("student");

  return (
    <AppShell profile={profile} navItems={STUDENT_NAV}>
      {children}
    </AppShell>
  );
}
