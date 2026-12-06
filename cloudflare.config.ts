import { defineConfig } from "cf/config";

import { api } from "./studio/project.ts";

export default defineConfig(({ mode }) => ({
  worker: {
    name: mode === "production" ? "nuverel" : "nuverel-qa",
    compatibilityDate: "2026-12-06",
    entrypoint: "@tanstack/react-start/server-entry",
    workersDev: true,
    previewUrls: false,
    env: {
      SANITY_PROJECT_ID: {
        type: "text",
        value: process.env.SANITY_PROJECT_ID ?? (mode === "development" ? "" : api.projectId),
      },
      SANITY_DATASET: {
        type: "text",
        value: process.env.SANITY_DATASET ?? api.dataset,
      },
      SANITY_PREVIEW_TOKEN:
        mode === "cms-preview" || mode === "qa" ? { type: "secret" } : undefined,
    },
    observability: {
      enabled: true,
      traces: { enabled: true },
    },
  },
}));
