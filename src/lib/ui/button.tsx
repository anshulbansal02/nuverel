import { Button as SdkButton } from "@ui-sdk/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

export const buttonVariants = cva(
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-sm text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed aria-disabled:cursor-not-allowed",
  {
    variants: {
      variant: {
        primary:
          "border border-selected bg-selected px-5 text-on-selected hover:opacity-90 aria-disabled:opacity-50 disabled:opacity-50",
        quiet: "px-3 text-ink hover:bg-media aria-disabled:text-disabled disabled:text-disabled",
        outline:
          "min-w-11 border border-control px-3 text-ink hover:border-ink aria-disabled:text-disabled disabled:text-disabled",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);

export function Button({
  variant,
  ...props
}: Omit<ComponentProps<typeof SdkButton>, "className" | "style"> &
  VariantProps<typeof buttonVariants>) {
  return <SdkButton {...props} className={buttonVariants({ variant })} />;
}
