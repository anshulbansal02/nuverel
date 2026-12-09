import { z } from "zod";

export const draftLimits = {
  name: 120,
  slug: 100,
  description: 4000,
  hsnCode: 8,
  color: 60,
  size: 20,
  sku: 64,
  variants: 20,
};

export const draftPatterns = {
  slug: "[a-z0-9]+(?:-[a-z0-9]+)*",
  price: "[0-9]{1,9}(?:\\.[0-9]{1,2})?",
  sku: "[A-Za-z0-9](?:[A-Za-z0-9._:]|-)*",
  hsnCode: "[0-9]{4}(?:[0-9]{2}){0,2}",
};

function matches(pattern: string) {
  return new RegExp(`^(?:${pattern})$`);
}

const variantSchema = z.object({
  color: z.string().trim().min(1).max(draftLimits.color),
  size: z.string().trim().min(1).max(draftLimits.size).toUpperCase(),
  sku: z.string().trim().min(1).max(draftLimits.sku).regex(matches(draftPatterns.sku)),
});

export const productDraftSchema = z.object({
  name: z.string().trim().min(1).max(draftLimits.name),
  slug: z.string().trim().max(draftLimits.slug).regex(matches(draftPatterns.slug)),
  categoryId: z.string().trim().min(1),
  description: z.string().trim().max(draftLimits.description),
  hsnCode: z
    .string()
    .trim()
    .regex(matches(`(?:${draftPatterns.hsnCode})?`))
    .default(""),
  price: z
    .string()
    .trim()
    .regex(matches(draftPatterns.price))
    .transform((price) => Math.round(Number(price) * 100)),
  variants: z.array(variantSchema).min(1).max(draftLimits.variants),
});

export type ProductDraftInput = z.input<typeof productDraftSchema>;
export type ProductDraft = z.output<typeof productDraftSchema>;

export function validateProductDraft(input: ProductDraftInput) {
  const parsed = productDraftSchema.safeParse(input);
  if (!parsed.success) return { status: "invalid" } as const;

  const skus = new Set<string>();
  const options = new Set<string>();
  for (const { sku, color, size } of parsed.data.variants) {
    const skuKey = sku.toLowerCase();
    const optionKey = JSON.stringify([color.toLowerCase(), size]);
    if (skus.has(skuKey)) return { status: "duplicateSku" } as const;
    if (options.has(optionKey)) return { status: "duplicateVariant" } as const;
    skus.add(skuKey);
    options.add(optionKey);
  }
  return { status: "valid", draft: parsed.data } as const;
}
