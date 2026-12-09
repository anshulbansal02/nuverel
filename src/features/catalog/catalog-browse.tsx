import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { PortraitImage } from "../../lib/ui/image";
import { Link } from "../../lib/ui/link";
import { CardGrid, Navigation, Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import { getSectionProducts, type Catalog, type Product, type ShopSection } from "./catalog";
import { catalogMessages } from "./messages";
import { rupees } from "./price";

const fromPrice = defineMessage<{ price: string }>({
  id: "catalog.fromPrice",
  defaultMessage: "From {price}",
});

export function ShopNavigation({
  sections,
  extra,
}: {
  sections: Catalog["sections"];
  extra?: React.ReactNode;
}) {
  const intl = useIntl();
  return (
    <Navigation label={intl.formatMessage(catalogMessages.sections)}>
      {sections.map((section) => (
        <Link
          key={section.slug}
          to="/shop/$section"
          params={{ section: section.slug }}
          variant="navigation"
          activeOptions={{ includeSearch: false }}
        >
          {section.label}
        </Link>
      ))}
      {extra}
    </Navigation>
  );
}

export function ShopSectionCards({ catalog }: { catalog: Catalog }) {
  if (!catalog.sections.length) {
    return (
      <Text>
        <FormattedMessage {...catalogMessages.sectionsUnavailable} />
      </Text>
    );
  }
  return (
    <CardGrid variant="sections">
      {catalog.sections.map((section) => {
        const cover = getSectionProducts(catalog, section)[0]?.photos[0];
        return (
          <li key={section.slug}>
            <Link to="/shop/$section" params={{ section: section.slug }} variant="card">
              <Text variant="strong">{section.label}</Text>
              {cover && (
                <PortraitImage
                  src={cover.src}
                  srcSet={cover.srcSet}
                  alt=""
                  sizes="(min-width: 80rem) 37rem, 50vw"
                />
              )}
            </Link>
          </li>
        );
      })}
    </CardGrid>
  );
}

export function SectionContents({
  section,
  products,
  categoryId,
}: {
  section: ShopSection;
  products: readonly Product[];
  categoryId?: string;
}) {
  const intl = useIntl();
  const categories = section.categories;
  return (
    <Stack>
      {categories.length > 1 && (
        <Navigation label={intl.formatMessage(catalogMessages.categories)}>
          <Link
            to="/shop/$section"
            params={{ section: section.slug }}
            search={{}}
            variant="navigation"
            aria-current={categoryId === undefined ? "page" : undefined}
            activeOptions={{ exact: true }}
          >
            <FormattedMessage {...catalogMessages.all} />
          </Link>
          {categories.map((category) => (
            <Link
              key={category.id}
              to="/shop/$section"
              params={{ section: section.slug }}
              search={{ category: category.id }}
              variant="navigation"
              aria-current={category.id === categoryId ? "page" : undefined}
              activeOptions={{ exact: true }}
            >
              {category.label}
            </Link>
          ))}
        </Navigation>
      )}
      {products.length === 0 ? (
        <Text>
          <FormattedMessage {...catalogMessages.empty} />
        </Text>
      ) : (
        <ProductGrid products={products} />
      )}
    </Stack>
  );
}

export function ProductGrid({ products }: { products: readonly Product[] }) {
  const intl = useIntl();
  return (
    <CardGrid>
      {products.map((product, index) => {
        const firstPrice = product.colours[0].priceInRupees;
        const price = rupees.format(
          Math.min(...product.colours.map(({ priceInRupees }) => priceInRupees)),
        );
        return (
          <li key={product.slug}>
            <Link to="/products/$slug" params={{ slug: product.slug }} variant="card">
              <PortraitImage
                src={product.photos[0].src}
                srcSet={product.photos[0].srcSet}
                alt=""
                loading={index === 0 ? "eager" : "lazy"}
                sizes="(min-width: 80rem) 24rem, (min-width: 48rem) 33vw, 50vw"
              />
              <Text variant="strong">{product.name}</Text>
            </Link>
            <Text variant="detail">
              {product.colours.some(({ priceInRupees }) => priceInRupees !== firstPrice)
                ? intl.formatMessage(fromPrice, { price })
                : price}
            </Text>
            {product.sample && (
              <Text variant="label">
                <FormattedMessage {...catalogMessages.sample} />
              </Text>
            )}
          </li>
        );
      })}
    </CardGrid>
  );
}
