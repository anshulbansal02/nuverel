import { useState, type FormEvent } from "react";
import { defineMessage, defineMessages, useIntl } from "react-intl";

import { Button } from "../../lib/ui/button";
import { Form, NumberField, SelectField } from "../../lib/ui/form";
import { Link } from "../../lib/ui/link";
import { Inline, Page, PageTitle, Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import { couponMessages } from "../coupons/messages";
import { catalogMessages } from "./messages";
import { saveStock, type loadStock } from "./stock";
import type { StockRow } from "./stock.server";

const messages = defineMessages({
  title: { id: "stock.title", defaultMessage: "Products & stock" },
  orders: { id: "stock.orders", defaultMessage: "Orders" },
  variant: { id: "stock.variant", defaultMessage: "Product variant" },
  quantity: { id: "stock.quantity", defaultMessage: "Available units" },
  save: { id: "stock.save", defaultMessage: "Save stock" },
  saved: { id: "stock.saved", defaultMessage: "Stock saved." },
  conflict: {
    id: "stock.conflict",
    defaultMessage:
      "Stock changed since you opened this variant. Review the current quantity before saving again.",
  },
  error: {
    id: "stock.error",
    defaultMessage: "We couldn't confirm this update. Reload to check the current stock.",
  },
  forbidden: {
    id: "stock.forbidden",
    defaultMessage: "You need staff access to manage stock.",
  },
  unavailable: { id: "stock.unavailable", defaultMessage: "Stock management is unavailable." },
  empty: { id: "stock.empty", defaultMessage: "There are no product variants to edit." },
});

const variantOption = defineMessage<{ product: string; color: string; size: string }>({
  id: "stock.variantOption",
  defaultMessage: "{product} · {color} · {size}",
});
const skuLabel = defineMessage<{ sku: string }>({ id: "stock.sku", defaultMessage: "SKU {sku}" });

type StockResult = Awaited<ReturnType<typeof loadStock>>;

export function StockPage({ result }: { result: StockResult }) {
  const intl = useIntl();

  return (
    <Page>
      <Stack>
        <PageTitle>{intl.formatMessage(messages.title)}</PageTitle>
        {result.status === "ready" ? (
          <>
            <Inline>
              <Link to="/admin/orders" search={{}}>
                {intl.formatMessage(messages.orders)}
              </Link>
              <Link to="/admin/coupons" search={{}}>
                {intl.formatMessage(couponMessages.title)}
              </Link>
              <Link to="/admin/products/new">{intl.formatMessage(catalogMessages.addProduct)}</Link>
              <Link to="/admin/products/import">
                {intl.formatMessage(catalogMessages.importProducts)}
              </Link>
              <Link to="/admin/products/photos">
                {intl.formatMessage(catalogMessages.productPhotos)}
              </Link>
            </Inline>
            <StockEditor initialRows={result.rows} />
          </>
        ) : (
          <Text>{intl.formatMessage(messages[result.status])}</Text>
        )}
      </Stack>
    </Page>
  );
}

function StockEditor({ initialRows }: { initialRows: StockRow[] }) {
  const intl = useIntl();
  const [rows, setRows] = useState(initialRows);
  const [selectedId, setSelectedId] = useState(initialRows[0]?.id);
  const [quantity, setQuantity] = useState(String(initialRows[0]?.quantity ?? ""));
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<"saved" | "conflict" | "error">();
  const selected = rows.find(({ id }) => id === selectedId);

  if (!selected) return <Text>{intl.formatMessage(messages.empty)}</Text>;
  const { id, sku, version } = selected;

  function selectVariant(nextId: string | null) {
    const row = rows.find(({ id }) => id === nextId);
    if (!row) return;
    setSelectedId(row.id);
    setQuantity(String(row.quantity));
    setFeedback(undefined);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const units = Number(quantity);
    if (pending || quantity === "" || units === selected?.quantity) return;

    setPending(true);
    setFeedback(undefined);
    try {
      const result = await saveStock({ data: { id, quantity: units, version } });
      if (result.status === "saved" || result.status === "conflict") {
        const { quantity, version } = result;
        setRows((previous) =>
          previous.map((row) => (row.id === id ? { ...row, quantity, version } : row)),
        );
        setQuantity(String(quantity));
        setFeedback(result.status);
      } else {
        setFeedback("error");
      }
    } catch {
      setFeedback("error");
    } finally {
      setPending(false);
    }
  }

  return (
    <Form onSubmit={submit}>
      <SelectField
        label={intl.formatMessage(messages.variant)}
        options={rows.map(({ id, product, color, size }) => ({
          value: id,
          label: intl.formatMessage(variantOption, { product, color, size }),
        }))}
        value={id}
        disabled={pending}
        onValueChange={selectVariant}
      />
      <Text variant="detail">{intl.formatMessage(skuLabel, { sku })}</Text>
      <NumberField
        label={intl.formatMessage(messages.quantity)}
        value={quantity}
        onValueChange={setQuantity}
        min={0}
        max={Number.MAX_SAFE_INTEGER}
        step={1}
        required
        disabled={pending}
      />
      <Button
        type="submit"
        disabled={pending || quantity === "" || Number(quantity) === selected.quantity}
      >
        {intl.formatMessage(messages.save)}
      </Button>
      <output>{feedback ? intl.formatMessage(messages[feedback]) : null}</output>
    </Form>
  );
}
