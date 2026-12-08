import { createFileRoute } from "@tanstack/react-router";
import { serveProductPhoto, storeProductPhoto } from "../features/catalog/product-photos.server";

export const Route = createFileRoute("/api/admin/product-photos")({
  server: {
    handlers: {
      GET: ({ request }) => serveProductPhoto(request),
      POST: ({ request }) => storeProductPhoto(request),
    },
  },
});
