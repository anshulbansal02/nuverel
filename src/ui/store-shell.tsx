import type { ReactNode } from "react";
import { defineMessages, useIntl } from "react-intl";

import { storefrontName } from "../config/branding";
import { BagProvider } from "../features/bag/bag-state";
import type { Catalog } from "../features/catalog/catalog";
import { ShopNavigation } from "../features/catalog/catalog-browse";
import { SearchPanel } from "../features/search/search-panel";
import { Link } from "../lib/ui/link";
import { Notifications } from "../lib/ui/notifications";
import { Inline, SiteFrame } from "../lib/ui/page";
import { BagPanel } from "./bag-panel";

const messages = defineMessages({
  notifications: { id: "store.notifications", defaultMessage: "Notifications" },
  dismiss: { id: "store.dismissNotification", defaultMessage: "Dismiss notification" },
});

export function StoreShell({ catalog, children }: { catalog: Catalog; children: ReactNode }) {
  const intl = useIntl();
  return (
    <BagProvider catalog={catalog}>
      <SiteFrame
        header={
          <Link to="/" variant="wordmark">
            {storefrontName}
          </Link>
        }
        navigation={<ShopNavigation sections={catalog.sections} />}
        actions={
          <Inline>
            <SearchPanel catalog={catalog} />
            <BagPanel />
          </Inline>
        }
      >
        {children}
      </SiteFrame>
      <Notifications
        label={intl.formatMessage(messages.notifications)}
        dismissLabel={intl.formatMessage(messages.dismiss)}
      />
    </BagProvider>
  );
}
