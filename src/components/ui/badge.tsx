import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default:
          "border-[#0B2C2E]/20 bg-[#0B2C2E] text-white dark:border-[#2DD4BF]/35 dark:bg-[#2DD4BF]/15 dark:text-[#5EEAD4]",
        lime: "border-emerald-600/30 bg-emerald-500/15 text-emerald-800 dark:border-[#4ADE80]/35 dark:bg-[#4ADE80]/15 dark:text-[#4ADE80]",
        red: "border-[#FF5C7A]/40 bg-[#FF5C7A]/15 text-[#be123c] dark:text-[#FF7A93]",
        amber:
          "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300",
        secondary:
          "border-border bg-white/60 dark:bg-white/10 text-foreground/90",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
