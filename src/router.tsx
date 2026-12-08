import { createRouter as createTanStackRouter } from "@tanstack/react-router";
import { mockCatalog } from "./features/catalog/mock-product";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  const router = createTanStackRouter({
    routeTree,
    context: { catalog: { sections: [], products: mockCatalog.products } },
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
  });

  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
