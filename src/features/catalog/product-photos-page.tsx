import { useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { defineMessage, defineMessages, useIntl } from "react-intl";

import { Button } from "../../lib/ui/button";
import { FileField, Form, FormSection, SelectField, TextField } from "../../lib/ui/form";
import { PortraitImage } from "../../lib/ui/image";
import { Link } from "../../lib/ui/link";
import { CardGrid, Inline, Page, PageTitle, Stack } from "../../lib/ui/page";
import { Text } from "../../lib/ui/text";
import type { loadProductPhotos } from "./load-product-photos";
import { catalogMessages } from "./messages";
import {
  productPhotoAltLimit,
  productPhotoEndpoint,
  productPhotoSourceBytes,
  productPhotoUrl,
  type PhotoUploadStatus,
  type ProductPhotoRecord,
} from "./product-photos";
import { publishProductDraft } from "./product-publishing";
import { resizeProductPhoto } from "./resize-product-photo";

const messages = defineMessages({
  stock: { id: "photos.stock", defaultMessage: "Products & stock" },
  draft: { id: "photos.draft", defaultMessage: "Draft product" },
  chooseDraft: { id: "photos.chooseDraft", defaultMessage: "Choose a draft product" },
  emptyDrafts: {
    id: "photos.emptyDrafts",
    defaultMessage: "Create a draft product before adding photos.",
  },
  upload: { id: "photos.upload", defaultMessage: "Upload photo" },
  uploading: { id: "photos.uploading", defaultMessage: "Preparing and uploading…" },
  chooseFile: { id: "photos.chooseFile", defaultMessage: "Choose photo" },
  alt: { id: "photos.alt", defaultMessage: "Image description" },
  altHelp: {
    id: "photos.altHelp",
    defaultMessage: "Describe what the photo shows, including useful details about the garment.",
  },
  preview: { id: "photos.preview", defaultMessage: "Saved photos" },
  emptyPhotos: { id: "photos.emptyPhotos", defaultMessage: "No photos yet." },
  saved: { id: "photos.saved", defaultMessage: "Photo saved." },
  invalid: {
    id: "photos.invalid",
    defaultMessage: "Choose a JPEG, PNG, or WebP photo up to 12 MB and add an image description.",
  },
  resizeError: {
    id: "photos.resizeError",
    defaultMessage: "This photo could not be resized. Try a smaller JPEG, PNG, or WebP file.",
  },
  notDraft: {
    id: "photos.notDraft",
    defaultMessage: "This product is no longer a draft. Reload before trying again.",
  },
  forbidden: {
    id: "photos.forbidden",
    defaultMessage: "You need staff access to manage product photos.",
  },
  unavailable: {
    id: "photos.unavailable",
    defaultMessage: "Photo storage is temporarily unavailable.",
  },
  retry: {
    id: "photos.retry",
    defaultMessage: "We couldn't confirm the upload. You can retry it.",
  },
  publish: { id: "photos.publish", defaultMessage: "Publish product" },
  publishing: { id: "photos.publishing", defaultMessage: "Publishing…" },
  incomplete: {
    id: "photos.incomplete",
    defaultMessage: "Add a photo and an active size and colour before publishing.",
  },
  invalidCategory: {
    id: "photos.invalidCategory",
    defaultMessage: "Publish this product’s category before publishing the product.",
  },
  publishUnavailable: {
    id: "photos.publishUnavailable",
    defaultMessage: "We couldn't confirm publication. You can try again.",
  },
});

const draftLabel = defineMessage<{ name: string; slug: string }>({
  id: "photos.draftOption",
  defaultMessage: "{name} ({slug})",
});

type Result = Awaited<ReturnType<typeof loadProductPhotos>>;
type Upload = { file: File; id: string };

export function ProductPhotosPage({
  result,
  selectProduct,
}: {
  result: Result;
  selectProduct: (product: string | null) => void;
}) {
  const intl = useIntl();
  return (
    <Page>
      <Stack>
        {result.status !== "forbidden" ? (
          <Inline>
            <Link to="/admin/stock">{intl.formatMessage(messages.stock)}</Link>
          </Inline>
        ) : null}
        <PageTitle>{intl.formatMessage(catalogMessages.productPhotos)}</PageTitle>
        {result.status === "ready" && result.drafts.length ? (
          <SelectField
            label={intl.formatMessage(messages.draft)}
            placeholder={intl.formatMessage(messages.chooseDraft)}
            value={result.selected?.id ?? null}
            onValueChange={selectProduct}
            options={result.drafts.map(({ id, name, slug }) => ({
              value: id,
              label: intl.formatMessage(draftLabel, { name, slug }),
            }))}
          />
        ) : (
          <Text>
            {intl.formatMessage(
              messages[result.status === "ready" ? "emptyDrafts" : result.status],
            )}
          </Text>
        )}
        {result.status === "ready" && result.selected ? (
          <PhotoForm
            key={result.selected.id}
            productId={result.selected.id}
            photos={result.photos}
          />
        ) : null}
      </Stack>
    </Page>
  );
}

function PhotoForm({ productId, photos }: { productId: string; photos: ProductPhotoRecord[] }) {
  const intl = useIntl();
  const router = useRouter();
  const [upload, setUpload] = useState<Upload>();
  const [pending, setPending] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [feedback, setFeedback] = useState<PhotoUploadStatus | "resizeError" | "retry">();
  const [publishFeedback, setPublishFeedback] = useState<
    "incomplete" | "forbidden" | "invalidCategory" | "notDraft" | "publishUnavailable"
  >();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formElement = event.currentTarget;
    const alt = String(new FormData(formElement).get("alt") ?? "").trim();
    if (!upload || !alt) {
      setFeedback("invalid");
      return;
    }
    setPending(true);
    setFeedback(undefined);

    try {
      const copies = await resizeProductPhoto(upload.file).catch(() => null);
      if (!copies) {
        setFeedback("resizeError");
        return;
      }
      const form = new FormData();
      form.set("productId", productId);
      form.set("uploadId", upload.id);
      form.set("alt", alt);
      for (const copy of copies) form.append("photos", copy, "photo.webp");
      const response = await fetch(productPhotoEndpoint, { method: "POST", body: form });
      const { status }: { status: PhotoUploadStatus } = await response.json();
      setFeedback(status === "unavailable" ? "retry" : status);
      if (status === "saved") {
        formElement.reset();
        setUpload(undefined);
        await router.invalidate();
      }
    } catch {
      setFeedback("retry");
    } finally {
      setPending(false);
    }
  }

  async function publish() {
    setPublishing(true);
    setPublishFeedback(undefined);
    try {
      const result = await publishProductDraft({ data: { productId } });
      if (result.status === "published") {
        await router.invalidate();
        await router.navigate({ to: "/products/$slug", params: { slug: result.slug } });
      } else {
        setPublishFeedback(result.status === "unavailable" ? "publishUnavailable" : result.status);
      }
    } catch {
      setPublishFeedback("publishUnavailable");
    } finally {
      setPublishing(false);
    }
  }

  return (
    <Stack>
      <Form onSubmit={submit}>
        <FormSection legend={intl.formatMessage(messages.upload)} disabled={pending || publishing}>
          <FileField
            label={intl.formatMessage(messages.chooseFile)}
            file={upload?.file ?? null}
            accept=".jpg,.jpeg,.png,.webp"
            maxSize={productPhotoSourceBytes}
            disabled={pending}
            onFileChange={(file) => {
              setUpload(file ? { file, id: crypto.randomUUID() } : undefined);
              setFeedback(undefined);
            }}
            onReject={() => {
              setUpload(undefined);
              setFeedback("invalid");
            }}
          />
          <TextField
            label={intl.formatMessage(messages.alt)}
            description={intl.formatMessage(messages.altHelp)}
            name="alt"
            maxLength={productPhotoAltLimit}
            required
          />
          <Inline>
            <Button type="submit" disabled={pending}>
              {intl.formatMessage(pending ? messages.uploading : messages.upload)}
            </Button>
          </Inline>
          <output>{feedback ? intl.formatMessage(messages[feedback]) : null}</output>
        </FormSection>
      </Form>
      <section aria-label={intl.formatMessage(messages.preview)}>
        {photos.length ? (
          <CardGrid variant="sections">
            {photos.map(({ id, alt, variants }) => {
              const url = (width: number) => productPhotoUrl(productPhotoEndpoint, id, width);
              return (
                <li key={id}>
                  <PortraitImage
                    alt={alt}
                    src={url(variants[0]?.width ?? 320)}
                    srcSet={variants.map(({ width }) => `${url(width)} ${width}w`).join(", ")}
                    sizes="(min-width: 42rem) 19rem, 50vw"
                    loading="lazy"
                  />
                </li>
              );
            })}
          </CardGrid>
        ) : (
          <Text>{intl.formatMessage(messages.emptyPhotos)}</Text>
        )}
      </section>
      {photos.length ? (
        <Inline>
          <Button disabled={pending || publishing} onClick={publish}>
            {intl.formatMessage(publishing ? messages.publishing : messages.publish)}
          </Button>
          <output>{publishFeedback ? intl.formatMessage(messages[publishFeedback]) : null}</output>
        </Inline>
      ) : null}
    </Stack>
  );
}
