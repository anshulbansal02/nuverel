import type { ReactNode } from "react";

import { Link } from "../lib/ui/link";
import { SiteFrame } from "../lib/ui/page";

export function StoreShell({ children }: { children: ReactNode }) {
  return (
    <SiteFrame
      header={
        <Link to="/" variant="wordmark">
          Nuverel
        </Link>
      }
    >
      {children}
    </SiteFrame>
  );
}
