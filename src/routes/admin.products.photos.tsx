import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { loadProductPhotos } from "../features/catalog/load-product-photos";
import { ProductPhotosPage } from "../features/catalog/product-photos-page";

export const Route = createFileRoute("/admin/products/photos")({
  validateSearch: z.object({ product: z.string().max(128).optional().catch(undefined) }),
  loaderDeps: ({ search }) => ({ product: search.product }),
  loader: {
    handler: ({ deps }) => loadProductPhotos({ data: deps }),
    staleReloadMode: "blocking",
  },
  headers: () => ({ "Cache-Control": "private, no-store" }),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  component: ProductPhotosRoute,
});

function ProductPhotosRoute() {
  const navigate = Route.useNavigate();
  return (
    <ProductPhotosPage
      result={Route.useLoaderData()}
      selectProduct={(product) => navigate({ search: { product: product ?? undefined } })}
    />
  );
}
