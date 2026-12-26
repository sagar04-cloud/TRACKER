import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

export async function requireMasterAdminApi(): Promise<
  | {
      ok: true;
      profile: Profile;
      supabase: Awaited<ReturnType<typeof createClient>>;
    }
  | { ok: false; response: NextResponse }
> {
  const { userId } = await auth();

  if (!userId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const supabase = await createClient();
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("clerk_user_id", userId)
    .single();

  if (
    error ||
    !profile ||
    !profile.is_active ||
    profile.role !== "master_admin"
  ) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden: Master Admin access required" },
        { status: 403 }
      ),
    };
  }

  return { ok: true, profile: profile as Profile, supabase };
}
