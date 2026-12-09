import { env } from "cloudflare:workers";

function binding(name: string): unknown {
  return Reflect.get(env, name);
}

export function catalogDatabase() {
  return binding("CATALOG_DB") as D1Database | undefined;
}

export function productMediaBucket() {
  return binding("PRODUCT_MEDIA") as R2Bucket | undefined;
}

export function clientIp(request: Request) {
  return request.headers.get("CF-Connecting-IP");
}

export const runtimeConfig = {
  get guestAuth() {
    const mode = import.meta.env.MODE;
    return {
      mode,
      origin: binding("GUEST_AUTH_ORIGIN"),
      secret: binding("GUEST_AUTH_SECRET"),
      contacts: binding("GUEST_AUTH_QA_CONTACTS"),
      limiter: binding("GUEST_AUTH_LIMIT") as RateLimit | undefined,
      emailDelivery: {
        provider: binding("GUEST_AUTH_EMAIL_PROVIDER"),
        from: binding("GUEST_AUTH_EMAIL_FROM"),
        resendKey: binding("GUEST_AUTH_RESEND_API_KEY"),
        sesRegion: binding("GUEST_AUTH_SES_REGION"),
        sesAccessKey: binding("GUEST_AUTH_SES_ACCESS_KEY"),
        sesSecret: binding("GUEST_AUTH_SES_SECRET"),
      },
    };
  },
  get delhiveryStaging() {
    return {
      token: import.meta.env.MODE === "qa" ? binding("DELHIVERY_STAGING_TOKEN") : undefined,
      client: binding("DELHIVERY_STAGING_CLIENT"),
      pickup: binding("DELHIVERY_STAGING_PICKUP"),
      bookFrom: binding("DELHIVERY_STAGING_BOOK_FROM"),
      parcel: binding("DELHIVERY_STAGING_PARCEL"),
    };
  },
  get staffAccess() {
    return {
      issuer: binding("CATALOG_ACCESS_ISSUER"),
      audience: binding("CATALOG_ACCESS_AUDIENCE"),
    };
  },
  get sanity() {
    return {
      projectId: binding("SANITY_PROJECT_ID"),
      dataset: binding("SANITY_DATASET"),
      previewToken: binding("SANITY_PREVIEW_TOKEN"),
    };
  },
  get razorpayTest() {
    return { key: binding("RAZORPAY_TEST_KEY_ID"), secret: binding("RAZORPAY_TEST_KEY_SECRET") };
  },
  get razorpayTestWebhookSecret() {
    return import.meta.env.MODE === "qa" || import.meta.env.MODE === "stock-local"
      ? binding("RAZORPAY_TEST_WEBHOOK_SECRET")
      : undefined;
  },
  get turnstile() {
    return {
      test: binding("CHECKOUT_TURNSTILE_TEST") === "true",
      siteKey: binding("CHECKOUT_TURNSTILE_SITE_KEY"),
      secret: binding("CHECKOUT_TURNSTILE_SECRET"),
    };
  },
  get checkoutLimiter() {
    return binding("CHECKOUT_RATE_LIMIT") as RateLimit | undefined;
  },
  get deliveryLimiter() {
    return binding("DELIVERY_RATE_LIMIT") as RateLimit | undefined;
  },
  get productPhotoLimiter() {
    return binding("PRODUCT_PHOTO_RATE_LIMIT") as RateLimit | undefined;
  },
};
