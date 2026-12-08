import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { IntlProvider } from "react-intl";

import { storefrontName } from "../config/branding";
import { loadCollections } from "../features/catalog/collection-content";
import { loadPublishedCatalog } from "../features/catalog/product-publishing";
import { storefrontLocale } from "../lib/i18n";
import appCss from "../styles.css?url";
import { StoreShell } from "../ui/store-shell";

export const Route = createRootRoute({
  loader: async () => {
    const [sections, products] = await Promise.all([loadCollections(), loadPublishedCatalog()]);
    return { sections: sections ?? [], products };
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
        title: storefrontName,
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
