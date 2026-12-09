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
      navigation:
        "inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline aria-current:font-semibold aria-current:underline",
      card: "flex min-w-0 flex-col gap-2 rounded-sm hover:underline underline-offset-4",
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

export function ExternalLink(props: Pick<ComponentProps<"a">, "href" | "children" | "rel">) {
  return <Anchor {...props} />;
}

export function DownloadLink({
  href,
  filename,
  children,
}: {
  href: string;
  filename: string;
  children: ComponentProps<"a">["children"];
}) {
  return (
    <Anchor href={href} download={filename}>
      {children}
    </Anchor>
  );
}
