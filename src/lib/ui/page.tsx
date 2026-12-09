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
    <h1 className="font-display text-4xl leading-tight tracking-tight wrap-anywhere text-balance lg:text-5xl">
      {children}
    </h1>
  );
}

export function SiteFrame({
  header,
  navigation,
  actions,
  children,
}: {
  header: ReactNode;
  navigation: ReactNode;
  actions: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-canvas font-body text-ink">
      <header className="border-b border-line">
        <div className="mx-auto grid min-h-16 max-w-7xl grid-cols-2 items-center justify-items-start gap-x-4 px-4 pt-2 sm:grid-cols-3 sm:px-8 sm:pt-0">
          {header}
          <div className="col-span-2 row-start-2 min-w-0 sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:justify-self-center">
            {navigation}
          </div>
          <div className="col-start-2 row-start-1 justify-self-end sm:col-start-3">{actions}</div>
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

export function Navigation({ label, children }: { label: string; children: ReactNode }) {
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-x-5">
      {children}
    </nav>
  );
}

const cardGridVariants = cva("grid grid-cols-2 gap-3 sm:gap-6", {
  variants: { variant: { products: "gap-y-6 @2xl:grid-cols-3", sections: "grid-cols-2" } },
  defaultVariants: { variant: "products" },
});

export function CardGrid({
  children,
  variant,
}: { children: ReactNode } & VariantProps<typeof cardGridVariants>) {
  return (
    <div className="min-w-0 @container">
      <ul className={cardGridVariants({ variant })}>{children}</ul>
    </div>
  );
}
