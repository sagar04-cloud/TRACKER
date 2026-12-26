import { requireRole } from "@/lib/auth";
import { MASTER_NAV } from "@/lib/navigation";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function MasterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireRole("master_admin");

  return (
    <AppShell profile={profile} navItems={MASTER_NAV}>
      {children}
    </AppShell>
  );
}
