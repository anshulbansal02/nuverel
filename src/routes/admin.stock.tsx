import { createFileRoute } from "@tanstack/react-router";

import { loadStock } from "../features/catalog/stock";
import { StockPage } from "../features/catalog/stock-editor";

export const Route = createFileRoute("/admin/stock")({
  loader: { handler: () => loadStock(), staleReloadMode: "blocking" },
  headers: () => ({ "Cache-Control": "no-store" }),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  component: StockRoute,
});

function StockRoute() {
  const result = Route.useLoaderData();
  return <StockPage result={result} />;
}
