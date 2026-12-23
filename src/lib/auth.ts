import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import {
  getDashboardPathForRole,
  type Profile,
  type UserRole,
} from "@/types/database";

export const getCurrentUserProfile = cache(
  async (): Promise<Profile | null> => {
    if (!isSupabaseConfigured()) {
      return null;
    }

    const supabase = await createClient();
    const { data: claimsData } = await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;

    if (!userId) {
      return null;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();

    if (!profile || !profile.is_active) {
      return null;
    }

    return profile as Profile;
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
