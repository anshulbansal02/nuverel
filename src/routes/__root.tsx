import { createRootRouteWithContext, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { IntlProvider } from "react-intl";

import type { Catalog } from "../features/catalog/catalog";
import { loadCollections } from "../features/catalog/collection-content";
import { loadAvailability } from "../features/catalog/stock";
import { storefrontLocale } from "../lib/i18n";
import appCss from "../styles.css?url";
import { StoreShell } from "../ui/store-shell";

export const Route = createRootRouteWithContext<{ catalog: Catalog }>()({
  loader: async ({ context }) => {
    const [sections, availability] = await Promise.all([loadCollections(), loadAvailability()]);
    const { catalog } = context;
    return {
      sections: sections ?? catalog.sections,
      products: availability
        ? catalog.products.map((product) => ({
            ...product,
            sizes: product.sizes.map((size) => ({ ...size, stock: availability[size.id] ?? 0 })),
          }))
        : catalog.products,
    };
  },
  headers: () => ({ "Cache-Control": "no-store" }),
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        title: "Nuverel",
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  shellComponent: RootDocument,
  component: Storefront,
});

function Storefront() {
  const catalog = Route.useLoaderData();
  return (
    <IntlProvider locale={storefrontLocale} defaultLocale={storefrontLocale}>
      <StoreShell catalog={catalog}>
        <Outlet />
      </StoreShell>
    </IntlProvider>
  );
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang={storefrontLocale}>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}

        <Scripts />
      </body>
    </html>
  );
}
