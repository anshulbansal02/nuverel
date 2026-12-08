import { z } from "zod";

import { runtimeConfig } from "../../config/runtime.server";
import { mockCatalog } from "./mock-product";

const settings = z.object({
  projectId: z.string().regex(/^[a-z0-9]+$/),
  dataset: z.string().regex(/^[a-z0-9_-]+$/),
  previewToken: z.string().min(1).optional(),
});

const content = z.object({
  result: z
    .array(
      z.object({
        slug: z.string().min(1),
        label: z.string().trim().min(1).max(60),
        categories: z
          .array(z.object({ id: z.string().min(1), label: z.string().trim().min(1).max(60) }))
          .min(1),
      }),
    )
    .min(1),
});

const query = '*[_id == "catalogNavigation"][0].sections[]{slug, label, categories[]{id, label}}';

export async function readCollections(perspective?: "published") {
  const sanity = runtimeConfig.sanity;
  if (import.meta.env.DEV && sanity.projectId === "") return mockCatalog.sections;

  const config = settings.safeParse(sanity);
  if (!config.success) return null;

  const { projectId, dataset, previewToken } = config.data;
  const token =
    perspective === "published" || import.meta.env.MODE === "production" ? undefined : previewToken;
  const url = new URL(`https://${projectId}.api.sanity.io/v2025-02-19/data/query/${dataset}`);
  url.searchParams.set("query", query);
  url.searchParams.set("perspective", token ? "drafts" : "published");

  try {
    const response = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    if (response.ok) {
      const parsed = content.safeParse(await response.json());
      if (parsed.success) return parsed.data.result;
    }
  } catch {
    // Keep browsing available if the CMS times out.
  }

  console.warn("Collection content unavailable");
  return null;
}
