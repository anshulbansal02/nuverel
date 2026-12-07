import { ChoiceGroup } from "../../lib/ui/choice-group";
import { ImageGallery } from "../../lib/ui/image-gallery";
import { MediaLayout, Page, PageTitle, Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import type { mockProduct } from "./mock-product";

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function ProductDetails({ product }: { product: typeof mockProduct }) {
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
          <Text variant="label">{product.category}</Text>
          <PageTitle>{product.name}</PageTitle>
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
          note="Sample price and stock for this preview."
        />
      </MediaLayout>
    </Page>
  );
}
