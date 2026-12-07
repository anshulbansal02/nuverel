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

## Product media

Keep production product photos and videos in a dedicated media service. The repository may contain small local mock assets under `public/mock-media/`. Choose the provider, delivery URLs, and upload workflow when we design catalog administration.

## Package manager check

On this scaffold, Bun 1.4.5 and pnpm 12.26.0 both passed formatting, linting, build, type checking, and a server-rendered homepage check with Node 24. Median fresh installs with warm caches over three local runs were 0.09 s for Bun and 0.19 s for pnpm. Keep the verified pnpm setup. Cloudflare documents both tools for Workers Builds. Deployment still needs verification. [Cloudflare build tooling](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/)
