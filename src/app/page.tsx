import { redirect } from "next/navigation";
import { getCurrentUserProfile } from "@/lib/auth";
import { getDashboardPathForRole } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const profile = await getCurrentUserProfile();

  if (!profile) {
    redirect("/login");
  }

  redirect(getDashboardPathForRole(profile.role));
}
