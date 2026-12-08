import { createFileRoute } from "@tanstack/react-router";

import { serveCheckout } from "../features/checkout/checkout-http.server";

export const Route = createFileRoute("/api/checkout")({
  server: { handlers: { POST: ({ request }) => serveCheckout(request) } },
});
