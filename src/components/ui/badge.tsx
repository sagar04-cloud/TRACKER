import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors",
  {
    variants: {
      variant: {
        default:
          "border-primary/30 bg-primary/15 text-primary dark:text-[#CABEFF]",
        lime: "border-[#65a30d]/35 bg-[#C6F432]/20 text-[#3f6212] dark:border-[#C6F432]/35 dark:bg-[#C6F432]/14 dark:text-[#C6F432]",
        red: "border-[#FF5C7A]/35 bg-[#FF5C7A]/15 text-[#be123c] dark:text-[#FF7A93]",
        amber:
          "border-amber-500/35 bg-amber-500/15 text-amber-800 dark:text-[#FBBF24]",
        secondary:
          "border-border bg-secondary text-secondary-foreground",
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
