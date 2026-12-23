import * as React from "react";
import { cn } from "@/lib/utils";

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-xl bg-secondary/80 dark:bg-[#1C1C2A]",
        className
      )}
      {...props}
    />
  );
}

export { Skeleton };
