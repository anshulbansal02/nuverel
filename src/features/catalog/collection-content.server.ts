import { env } from "cloudflare:workers";
import { z } from "zod";

import { mockCatalog } from "./mock-product";

const settings = z.object({
  SANITY_PROJECT_ID: z.string().regex(/^[a-z0-9]+$/),
  SANITY_DATASET: z.string().regex(/^[a-z0-9_-]+$/),
  SANITY_PREVIEW_TOKEN: z.string().min(1).optional(),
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
  const projectId = Reflect.get(env, "SANITY_PROJECT_ID");
  if (import.meta.env.DEV && projectId === "") return mockCatalog.sections;

  const config = settings.safeParse({
    SANITY_PROJECT_ID: projectId,
    SANITY_DATASET: Reflect.get(env, "SANITY_DATASET"),
    SANITY_PREVIEW_TOKEN: Reflect.get(env, "SANITY_PREVIEW_TOKEN"),
  });
  if (!config.success) return null;

  const { SANITY_PROJECT_ID: project, SANITY_DATASET: dataset, SANITY_PREVIEW_TOKEN } = config.data;
  const token =
    perspective === "published" || import.meta.env.MODE === "production"
      ? undefined
      : SANITY_PREVIEW_TOKEN;
  const url = new URL(`https://${project}.api.sanity.io/v2025-02-19/data/query/${dataset}`);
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
