import { createFileRoute } from "@tanstack/react-router";
import { serveStorefrontPhoto } from "../features/catalog/product-photos.server";

export const Route = createFileRoute("/api/product-photos")({
  server: {
    handlers: {
      GET: ({ request }) => serveStorefrontPhoto(request),
    },
  },
});
