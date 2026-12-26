import { cache } from "react";
import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import {
  getDashboardPathForRole,
  type Profile,
  type UserRole,
} from "@/types/database";

export function isClerkConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
      process.env.CLERK_SECRET_KEY
  );
}

export const getCurrentUserProfile = cache(
  async (): Promise<Profile | null> => {
    if (!isSupabaseConfigured() || !isClerkConfigured()) {
      return null;
    }

    const { userId } = await auth();
    if (!userId) {
      return null;
    }

    const supabase = await createClient();
    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    if (profile) {
      if (!profile.is_active) return null;
      return profile as Profile;
    }

    // First-login auto-link: match verified Clerk primary email to pre-seeded profile
    if (isAdminConfigured()) {
      const user = await currentUser();
      const primaryEmail =
        user?.emailAddresses.find(
          (e) => e.id === user.primaryEmailAddressId
        )?.emailAddress ?? user?.emailAddresses[0]?.emailAddress;

      if (primaryEmail) {
        const admin = createAdminClient();
        const { data: matched } = await admin
          .from("profiles")
          .select("*")
          .eq("email", primaryEmail.toLowerCase())
          .maybeSingle();

        if (matched) {
          const { data: linked } = await admin
            .from("profiles")
            .update({ clerk_user_id: userId })
            .eq("id", matched.id)
            .select("*")
            .single();

          if (linked && linked.is_active) {
            return linked as Profile;
          }
        }
      }
    }

    return null;
  }
);

export async function requireRole(expectedRole: UserRole): Promise<Profile> {
  const profile = await getCurrentUserProfile();

  if (!profile) {
    redirect("/login");
  }

  if (profile.role !== expectedRole) {
    redirect(getDashboardPathForRole(profile.role));
  }

  return profile;
}
