import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../lib/utils";

const alertCardVariants = cva("flex items-start gap-3 rounded-[12px] p-4", {
  variants: {
    variant: {
      warning: "bg-[var(--gold-bg)] text-[var(--gold)]",
      danger: "bg-[var(--terracotta-bg)] text-[var(--terracotta)]",
      info: "bg-[var(--success-bg)] text-[var(--success)]",
    },
  },
  defaultVariants: {
    variant: "warning",
  },
});

type AlertCardProps = React.HTMLAttributes<HTMLDivElement> &
  VariantProps<typeof alertCardVariants> & {
    icon?: string;
    title: string;
    description?: string;
  };

function AlertCard({
  className,
  variant,
  icon,
  title,
  description,
  ...props
}: AlertCardProps) {
  return (
    <div className={cn(alertCardVariants({ variant }), className)} {...props}>
      {icon && <span className="text-lg leading-none">{icon}</span>}
      <div>
        <p className="font-medium">{title}</p>
        {description && (
          <p className="mt-1 text-sm opacity-80">{description}</p>
        )}
      </div>
    </div>
  );
}

export { AlertCard, alertCardVariants };
export type { AlertCardProps };
