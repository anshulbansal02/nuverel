# Collection publishing

Open **Collections** in [Nuverel Studio](https://nuverel.sanity.studio/). Edit the names or drag sections and categories into order. The catalog keeps their existing URLs and product assignments.

Review the draft on the [private QA storefront](https://nuverel-qa.fpksrmnhhw.workers.dev/). **Publish** in Studio makes the new order and names appear on the next published storefront load without a code deploy. Product details, prices, and stock still come from the existing catalog source.

## Environments

- Use `SANITY_PROJECT_ID` and `SANITY_DATASET` as server-side Worker bindings. The project linked to the Studio and the dataset are recorded in [studio/project.ts](../studio/project.ts).
- Production reads Sanity’s live API using the published perspective. It uses the seeded catalog navigation if the CMS is unavailable.
- Hosted QA requires staff sign-in across the Worker. The `SANITY_PREVIEW_TOKEN` Worker secret is a read-only Sanity token for the draft view of the same document. Keep the Worker Access policy enabled when deploying QA. Other QA test data stays separate. [Cloudflare Worker Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) · [Sanity perspectives](https://www.sanity.io/docs/content-lake/perspectives)
- Local development uses fixtures by default. Run `pnpm dev --mode cms-published` to verify published navigation. For local drafts, copy [.dev.vars.example](../.dev.vars.example) to `.dev.vars.cms-preview`, supply the read-only token, and run `pnpm dev --mode cms-preview`. Set `SANITY_DATASET=qa` on either command to use the isolated test dataset.

Run `pnpm --filter @nuverel/studio dev` for the local editor and `pnpm verify` to check both the storefront and Studio.
