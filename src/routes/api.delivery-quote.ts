import { createFileRoute } from "@tanstack/react-router";

import { serveDeliveryQuote } from "../features/delivery/delivery-quote.server";

export const Route = createFileRoute("/api/delivery-quote")({
  server: {
    handlers: {
      GET: ({ request }) => serveDeliveryQuote(request),
    },
  },
});
