import { defineConfig } from "cf/config";

export default defineConfig(({ mode }) => ({
  worker: {
    name: mode === "production" ? "nuverel" : "nuverel-qa",
    compatibilityDate: "2026-12-06",
    entrypoint: "@tanstack/react-start/server-entry",
    workersDev: true,
    observability: {
      enabled: true,
      traces: { enabled: true },
    },
  },
}));
