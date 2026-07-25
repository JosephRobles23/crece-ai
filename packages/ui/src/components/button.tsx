import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--olive)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-[var(--olive)] text-[var(--ivory)] hover:bg-[var(--olive-mid)]",
        secondary:
          "border-2 border-[var(--olive)] text-[var(--olive)] bg-transparent hover:bg-[var(--olive)] hover:text-[var(--ivory)]",
        ghost: "bg-transparent text-[var(--olive)] hover:bg-[var(--muted)]",
      },
      size: {
        sm: "h-8 px-3 text-sm rounded-[12px]",
        default: "h-10 px-4 text-sm rounded-[12px]",
        lg: "h-12 px-6 text-base rounded-[12px]",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
);

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants>;

function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
export type { ButtonProps };
