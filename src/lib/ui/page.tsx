import { cva, type VariantProps } from "class-variance-authority";
import type { ReactNode } from "react";

const pageVariants = cva("mx-auto w-full px-4 py-6 sm:px-8 lg:py-12", {
  variants: { width: { standard: "max-w-2xl", wide: "max-w-7xl" } },
  defaultVariants: { width: "standard" },
});

export function Page({
  children,
  width,
}: { children: ReactNode } & VariantProps<typeof pageVariants>) {
  return <main className={pageVariants({ width })}>{children}</main>;
}

export function PageTitle({ children }: { children: ReactNode }) {
  return (
    <h1 className="font-display text-4xl leading-tight tracking-tight text-balance lg:text-5xl">
      {children}
    </h1>
  );
}

export function SiteFrame({ header, children }: { header: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-canvas font-body text-ink">
      <header className="border-b border-line">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-8">
          {header}
        </div>
      </header>
      {children}
    </div>
  );
}

export function MediaLayout({ media, children }: { media: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-8 lg:grid-cols-2 lg:items-start lg:gap-14 xl:gap-20">
      {media}
      <div className="flex min-w-0 flex-col gap-7 lg:pt-8">{children}</div>
    </div>
  );
}

export function Stack({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4">{children}</div>;
}

export function Inline({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}
