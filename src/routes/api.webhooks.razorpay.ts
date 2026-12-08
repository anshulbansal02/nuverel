import { createFileRoute } from "@tanstack/react-router";

import { serveRazorpayWebhook } from "../features/checkout/razorpay-webhook.server";

export const Route = createFileRoute("/api/webhooks/razorpay")({
  server: { handlers: { POST: ({ request }) => serveRazorpayWebhook(request) } },
});
