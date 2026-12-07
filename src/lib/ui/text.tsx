import { cva, type VariantProps } from "class-variance-authority";
import type { ReactNode } from "react";

const textVariants = cva("", {
  variants: {
    variant: {
      body: "max-w-prose text-base leading-relaxed text-muted",
      detail: "text-sm text-muted",
      label: "text-sm font-medium text-subtle",
      strong: "font-semibold",
      price: "text-2xl font-medium tabular-nums",
    },
  },
  defaultVariants: { variant: "body" },
});

export function Text({
  children,
  variant,
}: { children: ReactNode } & VariantProps<typeof textVariants>) {
  return <p className={textVariants({ variant })}>{children}</p>;
}
