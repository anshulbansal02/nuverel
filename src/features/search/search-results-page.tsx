import type { FormEvent } from "react";
import { useIntl } from "react-intl";

import { Button } from "../../lib/ui/button";
import { FieldRow, Form, SelectField, TextField } from "../../lib/ui/form";
import { Link } from "../../lib/ui/link";
import { Inline, Page, PageTitle, Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import { ProductGrid } from "../catalog/catalog-browse";
import type { Catalog, Product } from "../catalog/catalog";
import { catalogMessages } from "../catalog/messages";
import { searchMessages, searchResultsCount, searchResultsTitle } from "./messages";
import { searchFilterOptions, searchQueryLength, type ProductSearch } from "./search";

export function SearchResultsPage({
  catalog,
  filters,
  products,
  unavailable,
  onSearch,
}: {
  catalog: Catalog;
  filters: ProductSearch;
  products: readonly Product[];
  unavailable: boolean;
  onSearch: (filters: ProductSearch) => void;
}) {
  const intl = useIntl();
  const msg = (key: keyof typeof searchMessages) => intl.formatMessage(searchMessages[key]);
  const q = filters.q;
  const hasFilters = Boolean(filters.category || filters.size || filters.colour);
  const options = searchFilterOptions(catalog);
  const facets = [
    { key: "category", label: msg("category"), all: msg("allCategories") },
    { key: "size", label: msg("size"), all: msg("allSizes") },
    { key: "colour", label: intl.formatMessage(catalogMessages.colour), all: msg("allColours") },
  ] as const;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = new FormData(event.currentTarget).get("q");
    if (typeof query === "string") onSearch({ q: query.trim() });
  }

  return (
    <Page width="wide">
      <Stack>
        <PageTitle>
          {q ? intl.formatMessage(searchResultsTitle, { query: q }) : msg("title")}
        </PageTitle>
        <search>
          <Form key={q} onSubmit={submit}>
            <TextField
              label={msg("label")}
              name="q"
              type="search"
              defaultValue={q}
              maxLength={searchQueryLength}
              required
            />
            <Inline>
              <Button type="submit">{msg("title")}</Button>
            </Inline>
          </Form>
        </search>
        {unavailable ? (
          <Text>{msg("unavailable")}</Text>
        ) : q ? (
          <Stack>
            <FieldRow>
              {facets.map(({ key, all, label }) =>
                options[key].length ? (
                  <SelectField
                    key={key}
                    label={label}
                    value={filters[key] ?? ""}
                    options={[{ value: "", label: all }, ...options[key]]}
                    onValueChange={(value) => onSearch({ ...filters, [key]: value || undefined })}
                  />
                ) : null,
              )}
            </FieldRow>
            {hasFilters ? (
              <div>
                <Link to="/search" search={{ q }} resetScroll={false}>
                  {msg("clearFilters")}
                </Link>
              </div>
            ) : null}
            {products.length ? (
              <>
                <Text variant="detail">
                  <output>
                    {intl.formatMessage(searchResultsCount, { count: products.length })}
                  </output>
                </Text>
                <ProductGrid products={products} />
              </>
            ) : (
              <Text>
                <output>{msg(hasFilters ? "emptyFiltered" : "empty")}</output>
              </Text>
            )}
          </Stack>
        ) : null}
      </Stack>
    </Page>
  );
}
