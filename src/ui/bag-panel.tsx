import { useState } from "react";
import { useIntl } from "react-intl";

import { BagContents } from "../features/bag/bag-contents";
import { useBag } from "../features/bag/bag-state";
import { bagMessages } from "../features/bag/messages";
import { Icon } from "../lib/ui/icons";
import { Link } from "../lib/ui/link";
import { SidePanel } from "../lib/ui/side-panel";

export function BagPanel() {
  const intl = useIntl();
  const [open, setOpen] = useState(false);
  const { quantities } = useBag();
  const count = Object.values(quantities).reduce((sum, quantity) => sum + quantity, 0);

  return (
    <SidePanel
      open={open}
      onOpenChange={setOpen}
      title={intl.formatMessage(bagMessages.title)}
      triggerLabel={intl.formatMessage(bagMessages.open, { count })}
      closeLabel={intl.formatMessage(bagMessages.close)}
      trigger={
        <>
          <Icon name="bag" />
          {count}
        </>
      }
      footer={
        <Link to="/bag" variant="primary" onClick={() => setOpen(false)}>
          {intl.formatMessage(bagMessages.view)}
        </Link>
      }
    >
      <BagContents onOpenProduct={() => setOpen(false)} />
    </SidePanel>
  );
}
