import { useState } from "react";

import { BagContents } from "../features/bag/bag-contents";
import { useBag } from "../features/bag/bag-state";
import { Icon } from "../lib/ui/icons";
import { Link } from "../lib/ui/link";
import { SidePanel } from "../lib/ui/side-panel";

export function BagPanel() {
  const [open, setOpen] = useState(false);
  const { quantities } = useBag();
  const count = Object.values(quantities).reduce((sum, quantity) => sum + quantity, 0);

  return (
    <SidePanel
      open={open}
      onOpenChange={setOpen}
      title="Bag"
      triggerLabel={`Bag, ${count} ${count === 1 ? "item" : "items"}`}
      trigger={
        <>
          <Icon name="bag" />
          {count}
        </>
      }
      footer={
        <Link to="/bag" variant="primary" onClick={() => setOpen(false)}>
          View bag
        </Link>
      }
    >
      <BagContents onOpenProduct={() => setOpen(false)} />
    </SidePanel>
  );
}
