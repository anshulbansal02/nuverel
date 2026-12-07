import { createFileRoute } from "@tanstack/react-router";

import { ProductDraftPage } from "../features/catalog/product-draft-page";
import { loadProductDraftForm } from "../features/catalog/product-draft";

export const Route = createFileRoute("/admin/products/new")({
  loader: () => loadProductDraftForm(),
  headers: () => ({ "Cache-Control": "no-store" }),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  component: ProductDraftRoute,
});

function ProductDraftRoute() {
  return <ProductDraftPage result={Route.useLoaderData()} />;
}
