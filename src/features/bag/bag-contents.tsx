import { Button } from "../../lib/ui/button";
import { Icon } from "../../lib/ui/icons";
import { Link } from "../../lib/ui/link";
import { MediaList, MediaListItem } from "../../lib/ui/media-list";
import { notify } from "../../lib/ui/notifications";
import { Inline, Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import { rupees } from "../catalog/price";
import { useBag } from "./bag-state";

export function BagContents({ onOpenProduct }: { onOpenProduct?: () => void }) {
  const { lines, ready, changeQuantity, remove } = useBag();
  const total = lines.reduce(
    (sum, { colour, quantity }) => sum + quantity * colour.priceInRupees,
    0,
  );

  if (!ready) return <Text>Loading your bag…</Text>;
  if (lines.length === 0) return <Text>Your bag is empty.</Text>;

  return (
    <Stack>
      <MediaList>
        {lines.map(({ product, colour, size: { id, label, stock }, quantity }) => {
          const variantName = `${product.name}, ${colour.label}, size ${label}`;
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
                  aria-label={`Decrease quantity for ${variantName}`}
                  disabled={quantity <= 1}
                  focusableWhenDisabled
                  onClick={() => changeQuantity(id, -1)}
                >
                  <Icon name="minus" />
                </Button>
                <span aria-live="polite">{quantity}</span>
                <Button
                  variant="outline"
                  aria-label={`Increase quantity for ${variantName}`}
                  disabled={quantity >= stock}
                  focusableWhenDisabled
                  onClick={() => changeQuantity(id, 1)}
                >
                  <Icon name="plus" />
                </Button>
                <Button
                  variant="quiet"
                  aria-label={`Remove ${variantName}`}
                  onClick={() => {
                    remove(id);
                    notify(`Size ${label} removed`, {
                      id: `remove-${id}`,
                      action: { label: "Undo", onAction: () => changeQuantity(id, quantity) },
                    });
                  }}
                >
                  Remove
                </Button>
              </Inline>
            </MediaListItem>
          );
        })}
      </MediaList>
      <Text variant="strong">Subtotal {rupees.format(total)}</Text>
    </Stack>
  );
}
