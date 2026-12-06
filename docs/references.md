# Reference shortlist

## Storefront workflow

- Write a short `DESIGN.md` when we choose the first screen's visual direction. Capture the typography, spacing, colors, and interaction patterns Codex should reuse. [DESIGN.md specification](https://github.com/google-labs-code/design.md)
- Verify each customer-facing feature in a browser at phone and desktop widths. Include keyboard use and realistic edge cases, such as long product names, missing images, and loading or empty states when they apply. [Agent verification bookmark](https://x.com/addyosmani/status/2111604705340326393) · [UI stress-testing bookmark](https://x.com/joshtriedcoding/status/2108518140472689055)
- Use the `prune-tests` bookmark as a review rule. A test should catch a realistic error and keep passing through refactors that preserve behavior. [Test pruning bookmark](https://x.com/mazeincoding/status/2122718134679298058)
- The fast-CI bookmark screenshot sets a median pull request target under one minute and a 95th-percentile target under two minutes. It recommends timing queue, setup, and checks separately, cancelling superseded runs, and keeping verification intact when changing tools. Use measured bottlenecks to decide what to adopt. [Fast CI bookmark](https://x.com/pontusab/status/2123771160261529982)
- Try UI SDK's unstyled React components on the first feature that needs an interactive control, such as a drawer or dialog. Style them to fit the store and check keyboard and touch behavior before using them more widely. [UI SDK React docs](https://ui-sdk.dev/docs/react/installation)

## Framework recommendation

TanStack Start is the working choice. Its stable release and documented Workers deployment make it a candidate for the $0 launch. When we build the first feature, check the local development loop, docs for the APIs we need, storefront navigation, and production build on the free tier. Next.js is also viable on Workers through OpenNext. Vercel Hobby is for personal, non-commercial use. [TanStack Start 1.0](https://tanstack.com/blog/tanstack-start-1-0) · [Cloudflare TanStack guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/tanstack-start/) · [OpenNext](https://opennext.js.org/cloudflare) · [Vercel Hobby terms](https://vercel.com/docs/plans/hobby) · [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
