import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-primary/30 bg-primary/15 text-primary",
        lime: "border-[#C6F432]/40 bg-[#C6F432]/15 text-[#4e7400] dark:text-[#C6F432]",
        red: "border-[#FF5C7A]/40 bg-[#FF5C7A]/15 text-[#d92d50] dark:text-[#FF5C7A]",
        amber: "border-amber-500/40 bg-amber-500/15 text-amber-600 dark:text-amber-400",
        secondary: "border-border bg-secondary text-secondary-foreground",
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
