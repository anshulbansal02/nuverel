import { useState, type ReactNode } from "react";
import { FormattedMessage } from "react-intl";

import { Button } from "../../lib/ui/button";
import { ChoiceGroup } from "../../lib/ui/choice-group";
import { ImageGallery } from "../../lib/ui/image-gallery";
import { Inline, MediaLayout, Page, PageTitle, Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import { useBag } from "../bag/bag-state";
import type { Product } from "./catalog";
import { catalogMessages } from "./messages";
import { rupees } from "./price";

export function ProductDetails({
  product,
  categoryLink,
}: {
  product: Product;
  categoryLink?: ReactNode;
}) {
  const [size, setSize] = useState<string | null>(null);
  const [confirmedQuantity, setConfirmedQuantity] = useState<number | null>(null);
  const selected = product.sizes.find(({ label }) => label === size);
  const { quantities, ready, changeQuantity } = useBag();
  const quantity = selected ? (quantities[selected.id] ?? 0) : 0;
  const atLimit = selected && quantity >= selected.stock;

  return (
    <Page width="wide">
      <MediaLayout
        media={
          <ImageGallery
            label="Product photos"
            photos={product.photos}
            width={640}
            height={960}
            sizes="(min-width: 75rem) 31rem, (min-width: 64rem) 44vw, (min-width: 36rem) calc(100vw - 9rem), calc(100vw - 2rem)"
          />
        }
      >
        <Stack>
          {categoryLink}
          <PageTitle>{product.name}</PageTitle>
          {product.sample && (
            <Text variant="label">
              <FormattedMessage {...catalogMessages.sample} />
            </Text>
          )}
          <Text variant="price">{rupees.format(product.priceInRupees)}</Text>
          <Text>{product.description}</Text>
          <Text variant="detail">
            <strong>Colour</strong> {product.color}
          </Text>
        </Stack>
        <ChoiceGroup
          label="Select size"
          options={product.sizes.map(({ label, stock }) => ({ label, disabled: stock === 0 }))}
          disabledLabel="sold out"
          value={size}
          onValueChange={(value) => {
            setSize(value);
            setConfirmedQuantity(null);
          }}
          disabled={!ready}
        />
        <Inline>
          <Button
            disabled={!ready || !selected || atLimit}
            focusableWhenDisabled
            onClick={() => {
              if (selected && changeQuantity(selected.id, 1)) {
                setConfirmedQuantity(quantity + 1);
              }
            }}
          >
            Add to bag
          </Button>
          {selected && ready && (
            <Text variant="detail">
              {quantity} in bag{atLimit ? " · Stock limit reached" : ""}
            </Text>
          )}
          <output>{confirmedQuantity === quantity ? "Added to bag" : ""}</output>
        </Inline>
      </MediaLayout>
    </Page>
  );
}
