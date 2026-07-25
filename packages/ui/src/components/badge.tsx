import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-[999px] px-3 py-1 text-xs font-medium",
  {
    variants: {
      variant: {
        lime: "bg-[var(--lime)] text-[var(--olive)]",
        terracotta: "bg-[var(--terracotta-bg)] text-[var(--terracotta)]",
        gold: "bg-[var(--gold-bg)] text-[var(--gold)]",
        success: "bg-[var(--success-bg)] text-[var(--success)]",
        muted: "bg-[var(--muted)] text-[var(--olive-mid)]",
      },
    },
    defaultVariants: {
      variant: "lime",
    },
  }
);

type BadgeProps = React.HTMLAttributes<HTMLSpanElement> &
  VariantProps<typeof badgeVariants>;

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
export type { BadgeProps };
