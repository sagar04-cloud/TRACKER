"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

const emptySubscribe = () => () => {};

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!mounted) {
    return (
      <Button
        variant="outline"
        size={compact ? "icon" : "sm"}
        aria-label="Toggle theme"
        className="rounded-full"
      >
        <Moon className="h-4 w-4" />
      </Button>
    );
  }

  const isDark = resolvedTheme === "dark";

  return (
    <Button
      type="button"
      variant="outline"
      size={compact ? "icon" : "sm"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className="rounded-full gap-2 transition-all duration-200"
    >
      {isDark ? (
        <>
          <Sun className="h-4 w-4 text-[#FBBF24]" />
          {!compact && <span>Mist Light</span>}
        </>
      ) : (
        <>
          <Moon className="h-4 w-4 text-[#0B2C2E]" />
          {!compact && <span>Deep Teal</span>}
        </>
      )}
    </Button>
  );
}
