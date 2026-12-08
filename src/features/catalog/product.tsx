import { useState, type ReactNode } from "react";
import { defineMessage, defineMessages, FormattedMessage, useIntl } from "react-intl";

import { Button } from "../../lib/ui/button";
import { ChoiceGroup } from "../../lib/ui/choice-group";
import { ImageGallery } from "../../lib/ui/image-gallery";
import { Inline, MediaLayout, Page, PageTitle, Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import { useBag } from "../bag/bag-state";
import type { Product } from "./catalog";
import { catalogMessages } from "./messages";
import { rupees } from "./price";

const messages = defineMessages({
  photos: { id: "product.photos", defaultMessage: "Product photos" },
  choosePhoto: { id: "product.choosePhoto", defaultMessage: "Choose a photo" },
  size: { id: "product.size", defaultMessage: "Select size" },
  soldOut: { id: "product.soldOut", defaultMessage: "sold out" },
  add: { id: "product.add", defaultMessage: "Add to bag" },
  added: { id: "product.added", defaultMessage: "Added to bag" },
  stockLimit: { id: "product.stockLimit", defaultMessage: "Stock limit reached" },
});

const inBag = defineMessage<{ count: number }>({
  id: "product.inBag",
  defaultMessage: "{count, number} in bag",
});

export function ProductDetails({
  product,
  categoryLink,
}: {
  product: Product;
  categoryLink?: ReactNode;
}) {
  const intl = useIntl();
  const [colourId, setColourId] = useState(product.colours[0].id);
  const [size, setSize] = useState<string | null>(null);
  const [confirmedQuantity, setConfirmedQuantity] = useState<number | null>(null);
  const colour = product.colours.find(({ id }) => id === colourId) ?? product.colours[0];
  const selected = colour.sizes.find(({ label }) => label === size);
  const { quantities, ready, changeQuantity } = useBag();
  const quantity = selected ? (quantities[selected.id] ?? 0) : 0;
  const atLimit = selected && quantity >= selected.stock;

  return (
    <Page width="wide">
      <MediaLayout
        media={
          <ImageGallery
            label={intl.formatMessage(messages.photos)}
            indicatorLabel={intl.formatMessage(messages.choosePhoto)}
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
          <Text variant="price">{rupees.format(colour.priceInRupees)}</Text>
          <Text>{product.description}</Text>
          {product.colours.length === 1 ? (
            <Text variant="detail">
              <strong>
                <FormattedMessage {...catalogMessages.colour} />
              </strong>{" "}
              {colour.label}
            </Text>
          ) : null}
        </Stack>
        {product.colours.length > 1 ? (
          <ChoiceGroup
            label={intl.formatMessage(catalogMessages.colour)}
            options={product.colours.map(({ id, label }) => ({
              value: id,
              label,
              disabled: false,
            }))}
            value={colour.id}
            onValueChange={(value) => {
              setColourId(value ?? product.colours[0].id);
              setSize(null);
              setConfirmedQuantity(null);
            }}
          />
        ) : null}
        <ChoiceGroup
          label={intl.formatMessage(messages.size)}
          options={colour.sizes.map(({ label, stock }) => ({ label, disabled: stock === 0 }))}
          disabledLabel={intl.formatMessage(messages.soldOut)}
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
            <FormattedMessage {...messages.add} />
          </Button>
          {selected && ready && (
            <Text variant="detail">
              {intl.formatMessage(inBag, { count: quantity })}
              {atLimit && (
                <>
                  {" "}
                  · <FormattedMessage {...messages.stockLimit} />
                </>
              )}
            </Text>
          )}
          <output>
            {confirmedQuantity === quantity && <FormattedMessage {...messages.added} />}
          </output>
        </Inline>
      </MediaLayout>
    </Page>
  );
}
