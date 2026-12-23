import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

export async function requireMasterAdminApi(): Promise<
  | { ok: true; profile: Profile; supabase: Awaited<ReturnType<typeof createClient>> }
  | { ok: false; response: NextResponse }
> {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  if (error || !profile || !profile.is_active || profile.role !== "master_admin") {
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
