import { createRootRouteWithContext, HeadContent, Outlet, Scripts } from "@tanstack/react-router";

import type { Catalog } from "../features/catalog/catalog";
import appCss from "../styles.css?url";
import { StoreShell } from "../ui/store-shell";

export const Route = createRootRouteWithContext<{ catalog: Catalog }>()({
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
  const { catalog } = Route.useRouteContext();
  return (
    <StoreShell catalog={catalog}>
      <Outlet />
    </StoreShell>
  );
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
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
