import { createFileRoute } from "@tanstack/react-router";
import { storefrontPageTitle } from "../config/branding";
import { sellerMessages } from "../features/seller/messages";
import { loadSellerSettings } from "../features/seller/seller-settings";
import { SellerSettingsPage } from "../features/seller/seller-settings-page";

export const Route = createFileRoute("/admin/seller-settings")({
  loader: { handler: () => loadSellerSettings(), staleReloadMode: "blocking" },
  headers: () => ({ "Cache-Control": "private, no-store" }),
  head: () => ({
    meta: [
      { title: storefrontPageTitle(sellerMessages.settings.defaultMessage) },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SellerSettingsRoute,
});

function SellerSettingsRoute() {
  return <SellerSettingsPage result={Route.useLoaderData()} />;
}
