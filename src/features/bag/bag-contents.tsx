import { Button } from "../../lib/ui/button";
import { Icon } from "../../lib/ui/icons";
import { Link } from "../../lib/ui/link";
import { MediaList, MediaListItem } from "../../lib/ui/media-list";
import { notify } from "../../lib/ui/notifications";
import { Inline, Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import { rupees } from "../catalog/price";
import { useBag } from "./bag-state";
import { bagMessages } from "./messages";

export function BagContents({ onOpenProduct }: { onOpenProduct?: () => void }) {
  const intl = useIntl();
  const { lines, ready, changeQuantity, remove } = useBag();
  const total = lines.reduce(
    (sum, { colour, quantity }) => sum + quantity * colour.priceInRupees,
    0,
  );

  if (!ready) return <Text>{intl.formatMessage(bagMessages.loading)}</Text>;
  if (lines.length === 0) return <Text>{intl.formatMessage(bagMessages.empty)}</Text>;

  return (
    <Stack>
      <MediaList>
        {lines.map(({ product, colour, size: { id, label, stock }, quantity }) => {
          const variant = intl.formatMessage(bagMessages.variant, {
            product: product.name,
            colour: colour.label,
            size: label,
          });
          return (
            <MediaListItem key={id} thumbnail={{ src: product.photos[0].thumbnail, alt: "" }}>
              <Link to="/products/$slug" params={{ slug: product.slug }} onClick={onOpenProduct}>
                {product.name}
              </Link>
              <Text variant="detail">
                {colour.label} · {label}
              </Text>
              <Text variant="strong">{rupees.format(colour.priceInRupees * quantity)}</Text>
              <Inline>
                <Button
                  variant="outline"
                  aria-label={intl.formatMessage(bagMessages.decrease, { variant })}
                  disabled={quantity <= 1}
                  focusableWhenDisabled
                  onClick={() => changeQuantity(id, -1)}
                >
                  <Icon name="minus" />
                </Button>
                <span aria-live="polite">{quantity}</span>
                <Button
                  variant="outline"
                  aria-label={intl.formatMessage(bagMessages.increase, { variant })}
                  disabled={quantity >= stock}
                  focusableWhenDisabled
                  onClick={() => changeQuantity(id, 1)}
                >
                  <Icon name="plus" />
                </Button>
                <Button
                  variant="quiet"
                  aria-label={intl.formatMessage(bagMessages.removeVariant, { variant })}
                  onClick={() => {
                    remove(id);
                    notify(intl.formatMessage(bagMessages.removed, { variant }), {
                      id: `remove-${id}`,
                      action: {
                        label: intl.formatMessage(bagMessages.undo),
                        onAction: () => changeQuantity(id, quantity),
                      },
                    });
                  }}
                >
                  {intl.formatMessage(bagMessages.remove)}
                </Button>
              </Inline>
            </MediaListItem>
          );
        })}
      </MediaList>
      <Text variant="strong">
        {intl.formatMessage(bagMessages.subtotal, { amount: rupees.format(total) })}
      </Text>
    </Stack>
  );
}
import { useIntl } from "react-intl";
