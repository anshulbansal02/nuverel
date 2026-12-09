import { useState, type FormEvent } from "react";
import { defineMessage, defineMessages, useIntl } from "react-intl";

import { Button } from "../../lib/ui/button";
import { CheckboxField, FileField, Form, FormSection } from "../../lib/ui/form";
import { DownloadLink, Link } from "../../lib/ui/link";
import { Inline, Page, PageTitle, Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import { catalogCsvLimits, catalogCsvTemplate } from "./catalog-csv";
import type { CsvIssueCode } from "./catalog-csv.server";
import type { ImportPreviewItem } from "./catalog-import.server";
import { runCatalogImport } from "./catalog-import";
import { catalogMessages } from "./messages";
import type { loadProductDraftForm } from "./product-draft";

const messages = defineMessages({
  stock: { id: "catalogImport.stock", defaultMessage: "Products & stock" },
  file: { id: "catalogImport.file", defaultMessage: "Choose CSV file" },
  chooseFile: { id: "catalogImport.chooseFile", defaultMessage: "Choose a CSV file first." },
  fileRejected: {
    id: "catalogImport.fileRejected",
    defaultMessage: "Choose a CSV file up to 256 KB.",
  },
  template: { id: "catalogImport.template", defaultMessage: "Download CSV template" },
  templateHelp: {
    id: "catalogImport.templateHelp",
    defaultMessage: "Use one row per variant. Copy the category ID from the list below.",
  },
  categories: { id: "catalogImport.categories", defaultMessage: "Category IDs" },
  fileSection: { id: "catalogImport.fileSection", defaultMessage: "Import file" },
  updates: { id: "catalogImport.updates", defaultMessage: "Update matching products" },
  updateHelp: {
    id: "catalogImport.updateHelp",
    defaultMessage:
      "Matching uses the product URL slug. Existing stock and publication status stay as they are.",
  },
  preview: { id: "catalogImport.preview", defaultMessage: "Preview import" },
  review: { id: "catalogImport.review", defaultMessage: "Review import" },
  confirm: { id: "catalogImport.confirm", defaultMessage: "Confirm import" },
  working: { id: "catalogImport.working", defaultMessage: "Working…" },
  noChanges: { id: "catalogImport.noChanges", defaultMessage: "There are no changes to import." },
  invalid: {
    id: "catalogImport.invalid",
    defaultMessage: "Fix these CSV issues and preview again.",
  },
  forbidden: {
    id: "catalogImport.forbidden",
    defaultMessage: "You need staff access to import products.",
  },
  unavailable: {
    id: "catalogImport.unavailable",
    defaultMessage: "Product import is unavailable.",
  },
  categoriesUnavailable: {
    id: "catalogImport.categoriesUnavailable",
    defaultMessage: "Published categories are unavailable. Try again in a moment.",
  },
  stale: {
    id: "catalogImport.stale",
    defaultMessage:
      "The catalog changed since the preview. Preview the file again before importing.",
  },
  error: {
    id: "catalogImport.error",
    defaultMessage: "We couldn't confirm the import. Preview the file again to see what's saved.",
  },
  create: { id: "catalogImport.create", defaultMessage: "Create draft" },
  update: { id: "catalogImport.update", defaultMessage: "Update product" },
  skip: { id: "catalogImport.skip", defaultMessage: "Skip existing product" },
  unchanged: { id: "catalogImport.unchanged", defaultMessage: "Already up to date" },
  draft: { id: "catalogImport.draft", defaultMessage: "Draft" },
  published: { id: "catalogImport.published", defaultMessage: "Published" },
  archived: { id: "catalogImport.archived", defaultMessage: "Archived" },
  name: { id: "catalogImport.name", defaultMessage: "Name" },
  categoryId: { id: "catalogImport.category", defaultMessage: "Category" },
  price: { id: "catalogImport.price", defaultMessage: "Price" },
  description: { id: "catalogImport.description", defaultMessage: "Description" },
  hsnCode: { id: "catalogImport.hsnCode", defaultMessage: "HSN code" },
  blank: { id: "catalogImport.blank", defaultMessage: "Empty" },
});

const issues = defineMessages({
  tooLarge: { id: "catalogImport.issue.tooLarge", defaultMessage: "The file exceeds 256 KB." },
  tooManyRows: {
    id: "catalogImport.issue.tooManyRows",
    defaultMessage: "Split the file into batches of up to 100 variant rows.",
  },
  header: { id: "catalogImport.issue.header", defaultMessage: "Use the template's column names." },
  empty: { id: "catalogImport.issue.empty", defaultMessage: "Add at least one variant row." },
  malformed: {
    id: "catalogImport.issue.malformed",
    defaultMessage: "Check CSV quoting and make sure each row has the template's columns.",
  },
  invalid: {
    id: "catalogImport.issue.invalid",
    defaultMessage: "Check the product details, any HSN code, and the colour, size and SKU.",
  },
  duplicateSku: {
    id: "catalogImport.issue.duplicateSku",
    defaultMessage: "Give each variant a unique SKU in the file.",
  },
  duplicateVariant: {
    id: "catalogImport.issue.duplicateVariant",
    defaultMessage: "Each product can include a colour and size combination once.",
  },
  differentDetails: {
    id: "catalogImport.issue.differentDetails",
    defaultMessage:
      "For the same slug, repeat the product details exactly or leave them blank after the first row.",
  },
  invalidCategory: {
    id: "catalogImport.issue.invalidCategory",
    defaultMessage: "Use a published category ID from the list.",
  },
  skuConflict: {
    id: "catalogImport.issue.skuConflict",
    defaultMessage: "This SKU already belongs to a different product, colour or size.",
  },
  variantConflict: {
    id: "catalogImport.issue.variantConflict",
    defaultMessage: "This colour and size already use a different SKU. Use the existing SKU.",
  },
} satisfies Record<CsvIssueCode, { id: string; defaultMessage: string }>);

const entries = {
  saved: defineMessage<{ count: number }>({
    id: "catalogImport.saved",
    defaultMessage: "{count, plural, one {# product imported.} other {# products imported.}}",
  }),
  record: defineMessage<{ row: number; issue: string }>({
    id: "catalogImport.record",
    defaultMessage: "CSV row {row}. {issue}",
  }),
  category: defineMessage<{ section: string; label: string; id: string }>({
    id: "catalogImport.categoryOption",
    defaultMessage: "{section} · {label} ({id})",
  }),
  product: defineMessage<{ action: string; name: string; slug: string }>({
    id: "catalogImport.product",
    defaultMessage: "{action}: {name} ({slug})",
  }),
  variant: defineMessage<{ color: string; size: string; sku: string }>({
    id: "catalogImport.variant",
    defaultMessage: "Add {color} · {size} ({sku})",
  }),
  value: defineMessage<{ field: string; value: string }>({
    id: "catalogImport.value",
    defaultMessage: "{field}: {value}",
  }),
  change: defineMessage<{ field: string; before: string; after: string }>({
    id: "catalogImport.change",
    defaultMessage: "{field}: {before} → {after}",
  }),
};

type FormResult = Awaited<ReturnType<typeof loadProductDraftForm>>;
type Categories = Extract<FormResult, { status: "ready" }>["categories"];
type ImportResult = Awaited<ReturnType<typeof runCatalogImport>>;
type Preview = Extract<ImportResult, { status: "preview" }>;
type Feedback =
  | Exclude<ImportResult, Preview>
  | { status: "chooseFile" | "fileRejected" | "error" };

export function CatalogImportPage({ result }: { result: FormResult }) {
  const intl = useIntl();
  return (
    <Page>
      <Stack>
        {result.status !== "forbidden" ? (
          <Inline>
            <Link to="/admin/stock">{intl.formatMessage(messages.stock)}</Link>
          </Inline>
        ) : null}
        <PageTitle>{intl.formatMessage(catalogMessages.importProducts)}</PageTitle>
        {result.status === "ready" ? (
          <CatalogImportForm categories={result.categories} />
        ) : (
          <Text>{intl.formatMessage(messages[result.status])}</Text>
        )}
      </Stack>
    </Page>
  );
}

function CatalogImportForm({ categories }: { categories: Categories }) {
  const intl = useIntl();
  const [file, setFile] = useState<File | null>(null);
  const [updateExisting, setUpdateExisting] = useState(false);
  const [review, setReview] = useState<{ csv: string; preview: Preview }>();
  const [feedback, setFeedback] = useState<Feedback>();
  const [pending, setPending] = useState(false);

  function clearReview() {
    setReview(undefined);
    setFeedback(undefined);
  }

  async function preview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearReview();
    if (!file) {
      setFeedback({ status: "chooseFile" });
      return;
    }
    setPending(true);
    try {
      const csv = await file.text();
      const result = await runCatalogImport({ data: { csv, updateExisting } });
      if (result.status === "preview") setReview({ csv, preview: result });
      else setFeedback(result);
    } catch {
      setFeedback({ status: "error" });
    } finally {
      setPending(false);
    }
  }

  async function confirm() {
    if (!review || pending) return;
    setPending(true);
    try {
      const result = await runCatalogImport({
        data: { csv: review.csv, updateExisting, previewToken: review.preview.token },
      });
      setFeedback(result.status === "preview" ? { status: "error" } : result);
    } catch {
      setFeedback({ status: "error" });
    } finally {
      setReview(undefined);
      setPending(false);
    }
  }

  return (
    <Stack>
      <Form onSubmit={preview}>
        <FormSection legend={intl.formatMessage(messages.fileSection)} disabled={pending}>
          <Inline>
            <DownloadLink
              href={`data:text/csv;charset=utf-8,${encodeURIComponent(catalogCsvTemplate)}`}
              filename="products.csv"
            >
              {intl.formatMessage(messages.template)}
            </DownloadLink>
          </Inline>
          <Text variant="detail">{intl.formatMessage(messages.templateHelp)}</Text>
          <FileField
            label={intl.formatMessage(messages.file)}
            file={file}
            accept=".csv"
            maxSize={catalogCsvLimits.bytes}
            disabled={pending}
            onFileChange={(next) => {
              setFile(next);
              clearReview();
            }}
            onReject={() => {
              setFile(null);
              clearReview();
              setFeedback({ status: "fileRejected" });
            }}
          />
          <CheckboxField
            label={intl.formatMessage(messages.updates)}
            checked={updateExisting}
            disabled={pending}
            onCheckedChange={(checked) => {
              setUpdateExisting(checked);
              clearReview();
            }}
          />
          <Text variant="detail">{intl.formatMessage(messages.updateHelp)}</Text>
          <Inline>
            <Button type="submit" disabled={pending}>
              {intl.formatMessage(messages.preview)}
            </Button>
          </Inline>
        </FormSection>
      </Form>
      <output>
        {pending ? intl.formatMessage(messages.working) : null}
        {feedback?.status === "saved"
          ? intl.formatMessage(entries.saved, { count: feedback.count })
          : feedback
            ? intl.formatMessage(messages[feedback.status])
            : null}
      </output>
      {feedback?.status === "invalid" ? (
        <Stack>
          {feedback.issues.map(({ row, code, value }) => {
            const issue = intl.formatMessage(issues[code]);
            return (
              <Text key={`${row}-${code}-${value}`} variant="detail">
                {row ? intl.formatMessage(entries.record, { row, issue }) : issue} {value}
              </Text>
            );
          })}
        </Stack>
      ) : null}
      {review ? (
        <FormSection legend={intl.formatMessage(messages.review)}>
          {review.preview.items.map((item) => (
            <PreviewItem key={item.slug} item={item} />
          ))}
          {review.preview.count > 0 ? (
            <Inline>
              <Button type="button" disabled={pending} onClick={confirm}>
                {intl.formatMessage(messages.confirm)}
              </Button>
            </Inline>
          ) : (
            <Text>{intl.formatMessage(messages.noChanges)}</Text>
          )}
        </FormSection>
      ) : null}
      <FormSection legend={intl.formatMessage(messages.categories)}>
        {categories.map(({ id, label, section }) => (
          <Text key={id} variant="detail">
            {intl.formatMessage(entries.category, { id, label, section })}
          </Text>
        ))}
      </FormSection>
    </Stack>
  );
}

function PreviewItem({ item }: { item: ImportPreviewItem }) {
  const intl = useIntl();
  function formatValue(value: string | number | null) {
    if (typeof value === "number") {
      return intl.formatNumber(value / 100, { style: "currency", currency: "INR" });
    }
    return value || intl.formatMessage(messages.blank);
  }

  return (
    <Stack>
      <Text variant="strong">
        {intl.formatMessage(entries.product, {
          action: intl.formatMessage(messages[item.action]),
          name: item.name,
          slug: item.slug,
        })}
      </Text>
      {item.action === "update" ? (
        <Text variant="detail">{intl.formatMessage(messages[item.status])}</Text>
      ) : null}
      {item.changes.map(({ field, before, after }) => {
        const label = intl.formatMessage(messages[field]);
        return (
          <Text key={field} variant="detail">
            {before === null
              ? intl.formatMessage(entries.value, { field: label, value: formatValue(after) })
              : intl.formatMessage(entries.change, {
                  field: label,
                  before: formatValue(before),
                  after: formatValue(after),
                })}
          </Text>
        );
      })}
      {item.addedVariants.map((variant) => (
        <Text key={variant.sku} variant="detail">
          {intl.formatMessage(entries.variant, variant)}
        </Text>
      ))}
    </Stack>
  );
}
