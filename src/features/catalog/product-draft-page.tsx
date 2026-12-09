import { useRef, useState, type FormEvent } from "react";
import { defineMessage, defineMessages, useIntl } from "react-intl";

import { Button } from "../../lib/ui/button";
import {
  FieldRow,
  Form,
  FormSection,
  SelectField,
  TextAreaField,
  TextField,
} from "../../lib/ui/form";
import { Link } from "../../lib/ui/link";
import { Inline, Page, PageTitle, Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import { catalogMessages } from "./messages";
import { draftLimits, draftPatterns } from "./product-draft-schema";
import { createProductDraft, type loadProductDraftForm } from "./product-draft";

const variantLabel = defineMessage<{ number: number }>({
  id: "productDraft.variant",
  defaultMessage: "Variant {number}",
});
const removeVariantLabel = defineMessage<{ number: number }>({
  id: "productDraft.removeVariantLabel",
  defaultMessage: "Remove variant {number}",
});
const categoryLabel = defineMessage<{ section: string; label: string }>({
  id: "productDraft.categoryOption",
  defaultMessage: "{section} · {label}",
});
const savedLabel = defineMessage<{ name: string }>({
  id: "productDraft.saved",
  defaultMessage: "Draft saved for {name}.",
});

const messages = defineMessages({
  stock: { id: "productDraft.stock", defaultMessage: "Products & stock" },
  details: { id: "productDraft.details", defaultMessage: "Product details" },
  name: { id: "productDraft.name", defaultMessage: "Product name" },
  slug: { id: "productDraft.slug", defaultMessage: "URL slug" },
  slugHelp: {
    id: "productDraft.slugHelp",
    defaultMessage: "Use lowercase letters, numbers and hyphens, like linen-kurta.",
  },
  description: { id: "productDraft.description", defaultMessage: "Description (optional)" },
  hsnCode: { id: "productDraft.hsnCode", defaultMessage: "HSN code (optional)" },
  hsnCodeHelp: {
    id: "productDraft.hsnCodeHelp",
    defaultMessage: "Enter the product’s 4-, 6-, or 8-digit HSN code for invoicing and shipping.",
  },
  category: { id: "productDraft.category", defaultMessage: "Category" },
  chooseCategory: { id: "productDraft.chooseCategory", defaultMessage: "Choose a category" },
  price: { id: "productDraft.price", defaultMessage: "Price (₹)" },
  color: { id: "productDraft.color", defaultMessage: "Colour" },
  size: { id: "productDraft.size", defaultMessage: "Size" },
  sku: { id: "productDraft.sku", defaultMessage: "SKU" },
  addVariant: { id: "productDraft.addVariant", defaultMessage: "Add variant" },
  removeVariant: { id: "productDraft.removeVariant", defaultMessage: "Remove" },
  save: { id: "productDraft.save", defaultMessage: "Save draft" },
  saving: { id: "productDraft.saving", defaultMessage: "Saving draft…" },
  another: { id: "productDraft.another", defaultMessage: "Add another product" },
  forbidden: {
    id: "productDraft.forbidden",
    defaultMessage: "You need staff access to add products.",
  },
  unavailable: {
    id: "productDraft.unavailable",
    defaultMessage: "Product drafts are unavailable.",
  },
  categoriesUnavailable: {
    id: "productDraft.categoriesUnavailable",
    defaultMessage: "Published categories are unavailable. Try again in a moment.",
  },
  invalid: {
    id: "productDraft.invalid",
    defaultMessage: "Check the product details and variants, then try again.",
  },
  invalidCategory: {
    id: "productDraft.invalidCategory",
    defaultMessage: "Choose a published category. Reload if the categories have changed.",
  },
  duplicateSku: {
    id: "productDraft.duplicateSku",
    defaultMessage: "Give each variant a different SKU.",
  },
  duplicateVariant: {
    id: "productDraft.duplicateVariant",
    defaultMessage: "Each colour and size combination can appear only once.",
  },
  slugInUse: { id: "productDraft.slugInUse", defaultMessage: "That URL slug is already in use." },
  skuInUse: {
    id: "productDraft.skuInUse",
    defaultMessage: "A SKU is already assigned to another variant.",
  },
  error: {
    id: "productDraft.error",
    defaultMessage: "We couldn't confirm the save. Check Products & stock before retrying.",
  },
});

type FormResult = Awaited<ReturnType<typeof loadProductDraftForm>>;
type Categories = Extract<FormResult, { status: "ready" }>["categories"];
type SaveStatus = Awaited<ReturnType<typeof createProductDraft>>["status"];

export function ProductDraftPage({ result }: { result: FormResult }) {
  const intl = useIntl();

  return (
    <Page>
      <Stack>
        {result.status !== "forbidden" ? (
          <Inline>
            <Link to="/admin/stock">{intl.formatMessage(messages.stock)}</Link>
          </Inline>
        ) : null}
        <PageTitle>{intl.formatMessage(catalogMessages.addProduct)}</PageTitle>
        {result.status === "ready" ? (
          <ProductDraftForm categories={result.categories} />
        ) : (
          <Text>{intl.formatMessage(messages[result.status])}</Text>
        )}
      </Stack>
    </Page>
  );
}

function ProductDraftForm({ categories }: { categories: Categories }) {
  const intl = useIntl();
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [variants, setVariants] = useState([0]);
  const nextVariant = useRef(1);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<Exclude<SaveStatus, "saved"> | "error">();
  const [savedName, setSavedName] = useState<string>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || savedName) return;
    if (!categoryId) {
      setFeedback("invalidCategory");
      return;
    }

    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const sizes = form.getAll("size");
    const skus = form.getAll("sku");
    const draft = {
      name,
      categoryId,
      slug: String(form.get("slug") ?? ""),
      description: String(form.get("description") ?? ""),
      hsnCode: String(form.get("hsnCode") ?? ""),
      price: String(form.get("price") ?? ""),
      variants: form.getAll("color").map((color, index) => ({
        color: String(color),
        size: String(sizes[index] ?? ""),
        sku: String(skus[index] ?? ""),
      })),
    };

    setPending(true);
    setFeedback(undefined);
    try {
      const result = await createProductDraft({ data: draft });
      if (result.status === "saved") {
        setSavedName(name);
      } else {
        setFeedback(result.status);
      }
    } catch {
      setFeedback("error");
    } finally {
      setPending(false);
    }
  }

  function reset() {
    setCategoryId(null);
    setVariants([nextVariant.current++]);
    setSavedName(undefined);
  }

  const disabled = pending || Boolean(savedName);

  return (
    <Form onSubmit={submit} onReset={reset}>
      <FormSection legend={intl.formatMessage(messages.details)} disabled={disabled}>
        <TextField
          label={intl.formatMessage(messages.name)}
          name="name"
          maxLength={draftLimits.name}
          required
        />
        <FieldRow>
          <TextField
            label={intl.formatMessage(messages.slug)}
            description={intl.formatMessage(messages.slugHelp)}
            name="slug"
            autoCapitalize="none"
            maxLength={draftLimits.slug}
            pattern={draftPatterns.slug}
            required
          />
          <TextField
            label={intl.formatMessage(messages.price)}
            name="price"
            inputMode="decimal"
            maxLength={12}
            pattern={draftPatterns.price}
            required
          />
        </FieldRow>
        <SelectField
          label={intl.formatMessage(messages.category)}
          placeholder={intl.formatMessage(messages.chooseCategory)}
          options={categories.map(({ id, label, section }) => ({
            value: id,
            label: intl.formatMessage(categoryLabel, { label, section }),
          }))}
          value={categoryId}
          disabled={disabled}
          onValueChange={setCategoryId}
        />
        <TextAreaField
          label={intl.formatMessage(messages.description)}
          name="description"
          rows={3}
          maxLength={draftLimits.description}
        />
        <TextField
          label={intl.formatMessage(messages.hsnCode)}
          description={intl.formatMessage(messages.hsnCodeHelp)}
          name="hsnCode"
          inputMode="numeric"
          maxLength={draftLimits.hsnCode}
          pattern={draftPatterns.hsnCode}
        />
      </FormSection>

      {variants.map((id, index) => (
        <FormSection
          key={id}
          legend={intl.formatMessage(variantLabel, { number: index + 1 })}
          disabled={disabled}
        >
          <FieldRow>
            <TextField
              label={intl.formatMessage(messages.color)}
              name="color"
              maxLength={draftLimits.color}
              required
            />
            <TextField
              label={intl.formatMessage(messages.size)}
              name="size"
              maxLength={draftLimits.size}
              required
            />
            <TextField
              label={intl.formatMessage(messages.sku)}
              name="sku"
              maxLength={draftLimits.sku}
              pattern={draftPatterns.sku}
              required
            />
          </FieldRow>
          {variants.length > 1 ? (
            <Inline>
              <Button
                type="button"
                variant="quiet"
                aria-label={intl.formatMessage(removeVariantLabel, { number: index + 1 })}
                onClick={() => setVariants((current) => current.filter((row) => row !== id))}
              >
                {intl.formatMessage(messages.removeVariant)}
              </Button>
            </Inline>
          ) : null}
        </FormSection>
      ))}

      <Inline>
        {savedName ? (
          <Button type="reset">{intl.formatMessage(messages.another)}</Button>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              disabled={disabled || variants.length >= draftLimits.variants}
              onClick={() => {
                const id = nextVariant.current++;
                setVariants((current) => [...current, id]);
              }}
            >
              {intl.formatMessage(messages.addVariant)}
            </Button>
            <Button type="submit" disabled={pending}>
              {intl.formatMessage(pending ? messages.saving : messages.save)}
            </Button>
          </>
        )}
      </Inline>
      <output>
        {savedName ? intl.formatMessage(savedLabel, { name: savedName }) : null}
        {feedback ? intl.formatMessage(messages[feedback]) : null}
      </output>
    </Form>
  );
}
