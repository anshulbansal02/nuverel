import { env } from "cloudflare:workers";
import { imageSize } from "image-size";
import { z } from "zod";

import { canManageCatalog, catalogDatabase } from "./catalog-environment.server";
import {
  photoWidths,
  productPhotoAltLimit,
  productPhotoMaxHeight,
  productPhotoVariantBytes,
  productPhotoWidths,
  type ProductPhotoRecord,
  type PhotoUploadStatus,
} from "./product-photos";

const privateHeaders = { "Cache-Control": "private, no-store" };
const maxBodyBytes = productPhotoWidths.length * productPhotoVariantBytes + 16 * 1024;
const uploadDetails = z.object({
  productId: z.string().min(1).max(128),
  uploadId: z.uuid(),
  alt: z.string().trim().min(1).max(productPhotoAltLimit),
});

export function productMediaBucket() {
  return Reflect.get(env, "PRODUCT_MEDIA") as R2Bucket | undefined;
}

export async function readDraftProducts(db: D1Database) {
  const { results } = await db
    .prepare("SELECT id, name, slug FROM products WHERE status = 'draft' ORDER BY name, slug")
    .all<{ id: string; name: string; slug: string }>();
  return results;
}

export async function readProductPhotos(db: D1Database, productId: string) {
  const { results } = await db
    .prepare(
      `SELECT m.id, m.alt_text AS alt, v.width, v.height
     FROM product_media m
     JOIN product_media_variants v ON v.media_id = m.id
     JOIN products p ON p.id = m.product_id
     WHERE m.product_id = ? AND p.status = 'draft'
     ORDER BY m.sort_order, m.id, v.width`,
    )
    .bind(productId)
    .all<{ id: string; alt: string; width: number; height: number }>();

  const photos = new Map<string, ProductPhotoRecord>();
  for (const { id, alt, width, height } of results) {
    const photo = photos.get(id) ?? { id, alt, variants: [] };
    photo.variants.push({ width, height });
    photos.set(id, photo);
  }
  return [...photos.values()];
}

async function readUploadForm(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data") || !request.body) {
    return null;
  }
  if (Number(request.headers.get("content-length")) > maxBodyBytes) return null;

  let bytes = 0;
  const stream = request.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        bytes += chunk.byteLength;
        if (bytes > maxBodyBytes) controller.error(new Error("Photo upload is too large"));
        else controller.enqueue(chunk);
      },
    }),
  );
  try {
    return await new Response(stream, { headers: request.headers }).formData();
  } catch {
    return null;
  }
}

async function validateVariants(files: FormDataEntryValue[]) {
  if (!files.length || files.length > productPhotoWidths.length) return null;
  const variants = [];
  for (const file of files) {
    if (
      !(file instanceof File) ||
      file.type !== "image/webp" ||
      file.size > productPhotoVariantBytes
    ) {
      return null;
    }
    const data = new Uint8Array(await file.arrayBuffer());
    try {
      const { type, width, height } = imageSize(data);
      if (type !== "webp" || !width || !height || height > productPhotoMaxHeight) return null;
      variants.push({ data, width, height });
    } catch {
      return null;
    }
  }
  variants.sort((a, b) => a.width - b.width);
  const largest = variants.at(-1);
  if (!largest || largest.width > Math.max(...productPhotoWidths)) return null;
  const expected = photoWidths(largest.width);
  if (
    expected.length !== variants.length ||
    variants.some(({ width }, index) => width !== expected[index])
  ) {
    return null;
  }
  return variants;
}

function uploadResponse(status: PhotoUploadStatus, code: number) {
  return Response.json({ status }, { status: code, headers: privateHeaders });
}

export async function storeProductPhoto(request: Request) {
  if (!(await canManageCatalog(request))) return uploadResponse("forbidden", 403);
  if (request.headers.get("Origin") !== new URL(request.url).origin) {
    return uploadResponse("forbidden", 403);
  }

  const db = catalogDatabase();
  const bucket = productMediaBucket();
  if (!db || !bucket) return uploadResponse("unavailable", 503);

  const form = await readUploadForm(request);
  if (!form) return uploadResponse("invalid", 400);
  const parsed = uploadDetails.safeParse({
    productId: form.get("productId"),
    uploadId: form.get("uploadId"),
    alt: form.get("alt"),
  });
  if (!parsed.success) return uploadResponse("invalid", 400);
  const { productId, uploadId, alt } = parsed.data;

  const draft = await db
    .prepare("SELECT id FROM products WHERE id = ? AND status = 'draft'")
    .bind(productId)
    .first();
  if (!draft) return uploadResponse("notDraft", 409);
  const findSaved = () =>
    db
      .prepare("SELECT id FROM product_media WHERE product_id = ? AND upload_id = ?")
      .bind(productId, uploadId)
      .first<string>("id");
  if (await findSaved()) return uploadResponse("saved", 200);

  const variants = await validateVariants(form.getAll("photos"));
  if (!variants) return uploadResponse("invalid", 400);
  const id = crypto.randomUUID();
  const objects = variants.map((variant) => ({
    ...variant,
    key: `products/${encodeURIComponent(productId)}/${id}/${variant.width}.webp`,
  }));
  const cleanup = async () => {
    try {
      await bucket.delete(objects.map(({ key }) => key));
    } catch {
      console.warn("Could not clean up unlinked product photo", { id });
    }
  };
  const written = await Promise.allSettled(
    objects.map(({ key, data }) =>
      bucket.put(key, data, { httpMetadata: { contentType: "image/webp" } }),
    ),
  );
  if (written.some((result) => result.status === "rejected")) {
    await cleanup();
    return uploadResponse("unavailable", 503);
  }

  try {
    const insertMedia = db
      .prepare(
        `INSERT INTO product_media (id, product_id, upload_id, alt_text, sort_order)
       SELECT ?, id, ?, ?, (SELECT COALESCE(MAX(sort_order) + 1, 0)
         FROM product_media WHERE product_id = products.id)
       FROM products WHERE id = ? AND status = 'draft'`,
      )
      .bind(id, uploadId, alt, productId);
    const insertVariant = db.prepare(
      "INSERT INTO product_media_variants (media_id, width, height, object_key) VALUES (?, ?, ?, ?)",
    );
    await db.batch([
      insertMedia,
      ...objects.map(({ width, height, key }) => insertVariant.bind(id, width, height, key)),
    ]);
    return uploadResponse("saved", 201);
  } catch {
    let saved: string | null;
    try {
      saved = await findSaved();
    } catch {
      // An uncertain commit may already reference these objects.
      return uploadResponse("unavailable", 503);
    }
    if (saved !== id) await cleanup();
    return saved ? uploadResponse("saved", 200) : uploadResponse("unavailable", 503);
  }
}

export async function serveProductPhoto(request: Request) {
  if (!(await canManageCatalog(request)))
    return new Response(null, { status: 403, headers: privateHeaders });
  return servePhoto(request, "draft");
}

export async function serveStorefrontPhoto(request: Request) {
  const limiter = Reflect.get(env, "PRODUCT_PHOTO_RATE_LIMIT") as RateLimit | undefined;
  if (!limiter) return new Response(null, { status: 503, headers: privateHeaders });

  try {
    const key = request.headers.get("CF-Connecting-IP") || "unknown";
    if (!(await limiter.limit({ key })).success) {
      return new Response(null, {
        status: 429,
        headers: { ...privateHeaders, "Retry-After": "60" },
      });
    }
  } catch {
    return new Response(null, { status: 503, headers: privateHeaders });
  }
  return servePhoto(request, "published");
}

async function servePhoto(request: Request, status: "draft" | "published") {
  const db = catalogDatabase();
  const bucket = productMediaBucket();
  if (!db || !bucket) return new Response(null, { status: 503, headers: privateHeaders });

  const query = new URL(request.url).searchParams;
  const id = z.uuid().safeParse(query.get("id"));
  const width = z.coerce
    .number()
    .int()
    .min(1)
    .max(Math.max(...productPhotoWidths))
    .safeParse(query.get("width"));
  if (!id.success || !width.success)
    return new Response(null, { status: 404, headers: privateHeaders });
  const key = await db
    .prepare(
      `SELECT v.object_key FROM product_media_variants v
       JOIN product_media m ON m.id = v.media_id
       JOIN products p ON p.id = m.product_id
       WHERE v.media_id = ? AND v.width = ? AND p.status = ?`,
    )
    .bind(id.data, width.data, status)
    .first<string>("object_key");
  const object = key ? await bucket.get(key) : null;
  if (!object) return new Response(null, { status: 404, headers: privateHeaders });
  return new Response(object.body, {
    headers: {
      ...privateHeaders,
      "Content-Type": "image/webp",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
