import { createLink } from "@tanstack/react-router";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { buttonVariants } from "./button";

const linkVariants = cva("focus-visible:outline-2 focus-visible:outline-offset-4", {
  variants: {
    variant: {
      text: "inline-flex min-h-11 items-center underline decoration-control underline-offset-4 hover:decoration-ink",
      wordmark: "font-display text-2xl tracking-widest uppercase",
      primary: buttonVariants(),
    },
  },
  defaultVariants: { variant: "text" },
});

function Anchor({
  children,
  variant,
  ...props
}: Omit<ComponentProps<"a">, "className" | "style"> & VariantProps<typeof linkVariants>) {
  return (
    <a {...props} className={linkVariants({ variant })}>
      {children}
    </a>
  );
}

export const Link = createLink(Anchor);
