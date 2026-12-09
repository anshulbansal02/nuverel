import { createFileRoute } from "@tanstack/react-router";
import { serveShopperAuth } from "../features/guest-orders/auth-http.server";

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }) => serveShopperAuth(request),
      POST: ({ request }) => serveShopperAuth(request),
    },
  },
});
