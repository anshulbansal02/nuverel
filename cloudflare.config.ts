import { defineConfig } from "cf/config";

import { api } from "./studio/project.ts";

const delhiveryStaging = process.env.DELHIVERY_STAGING_BOOKING === "true";
const guestEmailProvider = process.env.GUEST_AUTH_EMAIL_PROVIDER;

function optionalText(value: string | undefined) {
  return value ? { type: "text" as const, value } : undefined;
}

export default defineConfig(({ mode }) => ({
  worker: {
    name: mode === "production" ? "nuverel" : "nuverel-qa",
    compatibilityDate: "2026-12-06",
    entrypoint: "./src/worker.ts",
    workersDev: mode !== "production",
    previewUrls: false,
    triggers:
      mode === "qa" && (process.env.NUVEREL_RAZORPAY_TEST === "true" || delhiveryStaging)
        ? [{ type: "scheduled", schedule: "*/5 * * * *" }]
        : [],
    env: {
      ...((mode === "qa" || mode === "stock-local") && process.env.GUEST_AUTH_ORIGIN
        ? {
            GUEST_AUTH_ORIGIN: optionalText(process.env.GUEST_AUTH_ORIGIN),
            GUEST_AUTH_QA_CONTACTS: optionalText(process.env.GUEST_AUTH_QA_CONTACTS),
            GUEST_AUTH_SECRET: { type: "secret" as const },
            ...(mode === "qa" && guestEmailProvider
              ? {
                  GUEST_AUTH_EMAIL_PROVIDER: optionalText(guestEmailProvider),
                  GUEST_AUTH_EMAIL_FROM: optionalText(process.env.GUEST_AUTH_EMAIL_FROM),
                  ...(guestEmailProvider === "resend"
                    ? { GUEST_AUTH_RESEND_API_KEY: { type: "secret" as const } }
                    : {}),
                  ...(guestEmailProvider === "ses"
                    ? {
                        GUEST_AUTH_SES_REGION: optionalText(process.env.GUEST_AUTH_SES_REGION),
                        GUEST_AUTH_SES_ACCESS_KEY: { type: "secret" as const },
                        GUEST_AUTH_SES_SECRET: { type: "secret" as const },
                      }
                    : {}),
                }
              : {}),
            GUEST_AUTH_LIMIT: {
              type: "rate-limit" as const,
              namespace: "1006",
              simple: { limit: 20 as const, period: 60 as const },
            },
          }
        : {}),
      ...(mode === "qa" && delhiveryStaging
        ? {
            DELHIVERY_STAGING_TOKEN: { type: "secret" as const },
            DELHIVERY_STAGING_CLIENT: optionalText(process.env.DELHIVERY_STAGING_CLIENT),
            DELHIVERY_STAGING_PICKUP: optionalText(process.env.DELHIVERY_STAGING_PICKUP),
            DELHIVERY_STAGING_BOOK_FROM: optionalText(process.env.DELHIVERY_STAGING_BOOK_FROM),
            DELHIVERY_STAGING_PARCEL: optionalText(process.env.DELHIVERY_STAGING_PARCEL),
          }
        : {}),
      RAZORPAY_TEST_KEY_ID:
        (mode === "qa" || mode === "stock-local") && process.env.NUVEREL_RAZORPAY_TEST === "true"
          ? { type: "secret" }
          : undefined,
      RAZORPAY_TEST_KEY_SECRET:
        (mode === "qa" || mode === "stock-local") && process.env.NUVEREL_RAZORPAY_TEST === "true"
          ? { type: "secret" }
          : undefined,
      RAZORPAY_TEST_WEBHOOK_SECRET:
        (mode === "qa" || mode === "stock-local") &&
        process.env.NUVEREL_RAZORPAY_TEST === "true" &&
        process.env.NUVEREL_RAZORPAY_WEBHOOKS === "true"
          ? { type: "secret" }
          : undefined,
      CHECKOUT_RATE_LIMIT:
        mode === "qa" || mode === "stock-local"
          ? { type: "rate-limit", namespace: "1003", simple: { limit: 15, period: 60 } }
          : undefined,
      CHECKOUT_TURNSTILE_TEST:
        (mode === "qa" || mode === "stock-local") && !process.env.CHECKOUT_TURNSTILE_SITE_KEY
          ? { type: "text", value: "true" }
          : undefined,
      CHECKOUT_TURNSTILE_SITE_KEY: process.env.CHECKOUT_TURNSTILE_SITE_KEY
        ? { type: "text", value: process.env.CHECKOUT_TURNSTILE_SITE_KEY }
        : undefined,
      CHECKOUT_TURNSTILE_SECRET: process.env.CHECKOUT_TURNSTILE_SITE_KEY
        ? { type: "secret" }
        : undefined,
      DELIVERY_RATE_LIMIT: {
        type: "rate-limit",
        namespace: mode === "production" ? "1002" : "1001",
        simple: { limit: 20, period: 60 },
      },
      PRODUCT_PHOTO_RATE_LIMIT: {
        type: "rate-limit",
        namespace: mode === "production" ? "1005" : "1004",
        simple: { limit: 240, period: 60 },
      },
      PRODUCT_MEDIA:
        mode === "stock-local"
          ? { type: "r2", name: "nuverel-media-local" }
          : mode === "qa" && process.env.NUVEREL_MEDIA_BUCKET
            ? { type: "r2", name: process.env.NUVEREL_MEDIA_BUCKET }
            : undefined,
      CATALOG_DB:
        mode === "stock-local"
          ? { type: "d1", id: "00000000-0000-4000-8000-000000000001" }
          : mode === "qa" && process.env.NUVEREL_CATALOG_DB_ID
            ? { type: "d1", id: process.env.NUVEREL_CATALOG_DB_ID }
            : undefined,
      CATALOG_ACCESS_ISSUER:
        mode === "qa" && process.env.CATALOG_ACCESS_ISSUER
          ? { type: "text", value: process.env.CATALOG_ACCESS_ISSUER }
          : undefined,
      CATALOG_ACCESS_AUDIENCE:
        mode === "qa" && process.env.CATALOG_ACCESS_AUDIENCE
          ? { type: "text", value: process.env.CATALOG_ACCESS_AUDIENCE }
          : undefined,
      SANITY_PROJECT_ID: {
        type: "text",
        value:
          process.env.SANITY_PROJECT_ID ??
          (mode === "development" || mode === "stock-local" ? "" : api.projectId),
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
