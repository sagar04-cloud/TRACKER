"use client";

import * as React from "react";
import { useClerk } from "@clerk/nextjs";
import { LogOut, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SignOutButton({ compact = false }: { compact?: boolean }) {
  const { signOut } = useClerk();
  const [loading, setLoading] = React.useState(false);

  async function handleSignOut() {
    setLoading(true);
    try {
      await signOut({ redirectUrl: "/login" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size={compact ? "icon" : "sm"}
      onClick={handleSignOut}
      disabled={loading}
      aria-label="Sign out"
      className="rounded-full gap-2 hover:border-destructive/50 hover:text-destructive"
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <LogOut className="h-4 w-4" />
      )}
      {!compact && <span>Sign out</span>}
    </Button>
  );
}
