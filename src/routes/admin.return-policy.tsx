import { createFileRoute } from "@tanstack/react-router";
import { storefrontPageTitle } from "../config/branding";
import { returnPolicyMessages } from "../features/returns/messages";
import { loadReturnPolicy } from "../features/returns/return-policy";
import { ReturnPolicyPage } from "../features/returns/return-policy-page";

export const Route = createFileRoute("/admin/return-policy")({
  loader: { handler: () => loadReturnPolicy(), staleReloadMode: "blocking" },
  headers: () => ({ "Cache-Control": "private, no-store" }),
  head: () => ({
    meta: [
      { title: storefrontPageTitle(returnPolicyMessages.title.defaultMessage) },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ReturnPolicyRoute,
});

function ReturnPolicyRoute() {
  return <ReturnPolicyPage result={Route.useLoaderData()} />;
}
