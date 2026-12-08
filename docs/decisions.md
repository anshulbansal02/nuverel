# Decisions

Use Tailwind's built-in utilities for all storefront styling and Vercel UI SDK as the interactive primitive library. Check each primitive's rendered output against the styling rules before adopting it. Use shadcn/ui as a reference for component composition. Its official generators currently target Base UI, React Aria, and Radix. [UI SDK React docs](https://ui-sdk.dev/docs/react/installation) · [shadcn/ui supported bases](https://ui.shadcn.com/docs/changelog/2026-07-react-aria)

| Decision                                                         | Rationale                                                                                                                                                               |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Start a new project from scratch                                 | Build around the new store's launch needs.                                                                                                                              |
| Target $0 recurring tech costs at launch                         | Start on free tiers and check limits with the first useful build.                                                                                                       |
| Use Trenzura as a reference for store behavior                   | Decide the architecture and tooling independently.                                                                                                                      |
| Use TanStack Start as the working choice                         | Confirm local setup, agent-friendly docs, fast navigation, and free-tier deployment with the first storefront feature.                                                  |
| Bootstrap with React 19, TypeScript 7, Vite 8, Oxlint, and Oxfmt | Generate the app with the official TanStack CLI and use the Oxc CLIs to initialize linting and formatting.                                                              |
| Use pnpm with Node.js for development and CI                     | The scaffold and CI share a frozen lockfile, dependency release-age checks, and isolated installs. Keep package management separate from the production runtime choice. |
| Work one feature at a time                                       | Agree on the behavior and verify it before moving on.                                                                                                                   |

## Launch infrastructure

- Deploy one TanStack Start application to Cloudflare Workers per environment. Keep storefront pages, staff routes, and APIs in the same application so QA checks one deployable build with shared validation.
- Serve static assets directly and consider prerendering stable public pages. Render live catalog pages on the server. Authorize staff reads and writes server-side, and verify price and stock against D1 at checkout. Keep private and shopper-specific responses out of shared caches. [Cloudflare static asset billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) · [TanStack prerendering](https://tanstack.com/start/latest/docs/framework/react/guide/static-prerendering)
- Start with Workers Free and D1. Revisit the deployment split if measured limits or independent release needs justify it. Revisit the database if a launch requirement needs Postgres-specific capabilities. [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)

## Storefront content and locale

- Catalog data owns product membership, category labels, slugs, publication, and display order. Use the same typed catalog model with fixture data locally and published data when connected. Keep shopper-facing composition in code so editorial edits use the established design system.
- Use Sanity for public editorial content such as collection names and order and homepage copy. The storefront reads its sections and categories from Sanity, and admin forms validate published category IDs. Keep offline sample data in `fixtures/catalog.json`.
- Sanity manages collection names and order first. This publishing workflow uses the published and draft views of one document so staff can preview the same edit they publish. Other QA test data stays separate from production. [Sanity pricing](https://www.sanity.io/pricing) · [Content perspectives](https://www.sanity.io/docs/content-lake/perspectives)
- Start with English (India), `en-IN`. Use stable, feature-scoped message IDs for UI labels, errors and accessibility text. Use React Intl for messages and ICU plurals, and standard Intl formatting for currency and dates. CMS fields own editable copy by locale. Add other locale catalogs and language navigation when there is a translation to publish. [React Intl](https://formatjs.github.io/docs/react-intl/)

## Commerce data

- Use Cloudflare D1 for launch. A private Nuverel admin manages product records, variants, prices, and stock. D1 also owns orders, shipping details, payment references, and payment status when checkout is added. The payment provider handles payment details. [D1 limits](https://developers.cloudflare.com/d1/platform/limits/)
- Use separate D1 databases for QA and production, with the same migrations applied to local, QA, and production databases.
- Follow the [commerce data design](commerce-design.md) for schema and write rules.

## Product media

- Use Cloudflare R2 Standard for product media. Keep the QA bucket, `nuverel-media-qa`, private and separate from production. The R2 free allowance is shared across buckets in the account and excess usage is billed. [R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- Keep original photos backed up. Generate WebP copies at upload in widths of 320, 640, and 1,280 pixels, up to the original width. Use `srcset` and `sizes` so shoppers download a copy suited to their screen. Keep small local mock assets under `public/mock-media/`. [Responsive images](https://web.dev/learn/design/responsive-images)
- D1 stores stable object keys, alt text, and gallery order. Serve published copies through the Cloudflare cache on the media subdomain of the store domain. Keep draft and QA photos private. [R2 custom domains](https://developers.cloudflare.com/r2/buckets/public-buckets/)
- Start with photos. If launch products need video, use short MP4 clips that load on play.

## Package manager check

On this scaffold, Bun 1.4.5 and pnpm 12.26.0 both passed formatting, linting, build, type checking, and a server-rendered homepage check with Node 24. Median fresh installs with warm caches over three local runs were 0.09 s for Bun and 0.19 s for pnpm. Keep the verified pnpm setup. Cloudflare documents both tools for Workers Builds. Deployment still needs verification. [Cloudflare build tooling](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/)
