import * as React from "react";
import { cn } from "@/lib/utils";

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-3xl bg-white/40 dark:bg-white/10 backdrop-blur-md",
        className
      )}
      {...props}
    />
  );
}

export { Skeleton };
