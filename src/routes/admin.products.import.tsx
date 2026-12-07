import { createFileRoute } from "@tanstack/react-router";

import { CatalogImportPage } from "../features/catalog/catalog-import-page";
import { loadProductDraftForm } from "../features/catalog/product-draft";

export const Route = createFileRoute("/admin/products/import")({
  loader: () => loadProductDraftForm(),
  headers: () => ({ "Cache-Control": "no-store" }),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  component: CatalogImportRoute,
});

function CatalogImportRoute() {
  return <CatalogImportPage result={Route.useLoaderData()} />;
}
