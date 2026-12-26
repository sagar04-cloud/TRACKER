"use client";

import * as React from "react";
import { useSession } from "@clerk/nextjs";
import { createClerkSupabaseClient } from "@/lib/supabase/client";

export function useSupabase() {
  const { session } = useSession();

  return React.useMemo(
    () =>
      createClerkSupabaseClient(async () => {
        return (await session?.getToken()) ?? null;
      }),
    [session]
  );
}
