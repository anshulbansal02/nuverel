# Development workflow

## Delivery cadence

Use **discuss 2.5×, build 5×, test 1×, review 1×** for each milestone.

1. **Discuss.** Agree on the outcome and scope up front. Before QA, confirm what the combined build needs to prove. Use a brief mid-build check-in only when an open product decision affects the work. Record lasting decisions in the existing docs.
2. **Build.** Implement up to five related slices from the [roadmap](roadmap.md) in dependency order. Keep one small PR per slice, branch from current `main`, and wait for GitHub's required `verify` check before merging the verified head. Keep unfinished PRs in draft and confirm a dependency has merged before building on it.
3. **Test once.** Run `pnpm verify` on the combined candidate and exercise the changed workflows through their normal entry points with known inputs. Use private QA for hosted checks. If a later fix affects a verified workflow, retest that workflow. Record the evidence and remaining gaps. [Verification bookmark](https://x.com/addyosmani/status/2111604705340326393)
4. **Review once.** Review the combined result against the agreed behavior, repo rules, and UI review rules. Treat public deployment as a separate step and use the [launch checks below](#public-launch-security-review).

## Verification harness

Use the automated baseline throughout the build and check observable acceptance criteria in the combined QA pass.

- Pin runtime and tool versions, commit the dependency lockfile, and use the same commands for type checking, linting, and production builds locally and in CI.
- Run the full set of checks on every pull request. Aim for feedback within one minute. The first job took 29 seconds and the cached rerun took 24 seconds. If CI slows down, measure queue time, setup, and verification separately before changing tooling. [Baseline CI runs](https://github.com/anshulbansal02/nuverel/actions/runs/47619429793)
- Verify changed shopper behavior in the browser with known data and explicit expected outcomes. Check the first deployable build against free-tier limits.
- Add an automated test only when we can name the important failure it would catch and the baseline checks would miss. Assert an observable outcome or a business rule. Use isolated inputs and fixed external responses where appropriate.
- Review a proposed test by asking what realistic mistake would make it fail. Skip assertions about internal calls or markup details unless those details are part of the public contract.
- Report the checks that actually ran. When automated tests exist, report counts and skips, and fail a required test job if it discovers zero tests. Report browser checks, lint, types and build by name.

## Commerce data

- For each feature, record which source owns its data and where business rules are enforced. Select fixtures only in local server loaders. Pass the same domain types to routes and components in every environment. The router supplies the catalog to routes and the bag. [Agent workflow bookmark](https://x.com/mikeldking/status/2076724129185866076)
- When connecting real catalog, bag, or checkout data, let the shopper select a variant and quantity. Calculate trusted prices and enforce stock limits on the server using the variant's record. Cover sold-out stock and stock that changes between selection and purchase when those flows exist. [Data integrity bookmark](https://x.com/straceX/status/2098821728243773741)
- Allocate real stock atomically so two shoppers cannot buy the same last unit. Read confirmed orders and purchase availability from authoritative state. Keep transactions short, acquire multiple locks in a consistent order, and call external providers outside the transaction.
- Make order submissions and payment callbacks idempotent. Bound waits and safe retries. Define how pending payments resolve and when unused reservations expire. Verify concurrent last-unit purchases and duplicate payment events with known inputs when real checkout is introduced.

## Environment configuration

- Keep deployment hostnames and resource identifiers in the deployment settings for each environment. Document the configuration names, stable paths, and procedures here. Record individual verification runs in the PR.
- Use the same source and build pipeline locally, in QA, and in production. Supply environment-specific IDs, endpoints, and bindings through `cloudflare.config.ts` and deployment environment variables. Use separate resources and credentials per environment. Validate required values at the server boundary and keep the feature unavailable when its configuration is missing or invalid. [Twelve-Factor Config](https://www.12factor.net/config) · [Dev/prod parity](https://www.12factor.net/dev-prod-parity)
- Read server configuration and runtime bindings through [`src/config/runtime.server.ts`](../src/config/runtime.server.ts). That module owns the Workers import and maps binding names to what features need. Features validate the settings and keep provider behavior in their own modules. D1 queries and R2 storage still use their native APIs. A host change needs replacements for those services and the Worker entry point. [Workers bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/)
- Use Cloudflare Worker secrets for hosted runtime credentials. Install each value on the exact Worker for its environment. Expose only intentionally public values to the browser, such as the Turnstile site key. [Cloudflare Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
- Keep source credentials in 1Password. If local development needs a real sandbox credential, use the ignored `.dev.vars` file. Commit only empty examples and public test fixtures. Use separate test credentials for QA and live credentials for production.
- Keep GitHub Actions secrets for jobs that require credentials. PR verification uses read-only repository access. Keep the Cloudflare deployment credential in the branch-restricted QA environment and make it available only to the upload step. Secret scanning and push protection are enabled for the public repository. [GitHub Actions secrets](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets) · [Push protection](https://docs.github.com/en/code-security/concepts/secret-security/push-protection)

## Private QA deployment

1. Check the candidate on `main` and confirm its push run of **Checks** succeeded. Apply any pending [QA D1 migrations](commerce-design.md#running-the-stock-workflow) as a separate operation against the QA database. Record the migration filenames with the release.
2. Run **Deploy QA** on `main` from GitHub Actions. Select **dry run** to validate the QA build without uploading. The workflow requires successful CI for that exact commit and uses Cloudflare's prebuilt deployment with provisioning disabled.
3. Record the Git SHA and Worker version from the run. The workflow checks the unauthenticated Cloudflare Access redirect. Sign in and verify the batch's agreed workflows with known inputs.

Restrict the GitHub `qa` environment to the `main` branch. Populate the [workflow's environment settings](../.github/workflows/deploy-qa.yml) from the existing private deployment. Store the QA sign-in allowlist and the scoped Cloudflare API token as environment secrets. Keep runtime signing keys and provider credentials in Cloudflare. Cloudflare's Workers Scripts Write permission is account-scoped, so restrict the token to the intended account and keep it out of other environments.

If deployment fails after a migration, check database compatibility before restoring the last working Worker version. Resolve forward when the prior Worker cannot read the migrated schema. Production stays a separate explicit release. Add its protected workflow when the public launch is ready.

## Twelve-Factor App

Apply these conventions when adding features and reviewing releases. [The Twelve-Factor App](https://12factor.net/)

| Factor              | Nuverel convention                                                                                                                              |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Codebase            | Keep one Git repository and deploy the same application to separate environments.                                                               |
| Dependencies        | Declare dependencies and pin the lockfile. Install with pnpm in local development and CI.                                                       |
| Config              | Follow [environment configuration](#environment-configuration). Keep deployment values and credentials outside application code.                |
| Backing services    | Connect D1, R2, Sanity, payments, and shipping through bindings or small server-side adapters.                                                  |
| Build, release, run | Build a deployable Worker, release it with that environment's bindings, and run the deployed version. Record the deployed version for rollback. |
| Processes           | Keep Worker requests stateless. Store durable commerce data in D1 and persist media in R2.                                                      |
| Port binding        | Keep HTTP as the app entry point. Cloudflare supplies the hosted listener and Vite supplies the local development port.                         |
| Concurrency         | Let Workers scale request handling. Use database constraints and atomic writes for concurrent commerce changes.                                 |
| Disposability       | Bound external request times. Make writes safe to retry after an interruption and verify recovery through the normal entry point.               |
| Dev/prod parity     | Use the same application, migrations, and verification pipeline. Use isolated data and provider test credentials in QA.                         |
| Logs                | Send operational events to Workers Logs. Keep credentials, contact details, and payment payloads out of logs.                                   |
| Admin processes     | Run migrations and maintenance as one-off commands from the same repository, targeting an explicit environment.                                 |

## Public launch security review

Record the results against the release candidate before opening public checkout. Private QA and its test credentials stay isolated from live traffic.

| Area                         | Verify before launch                                                                                                                                                                                                               |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Access                       | Check the public hostname, admin authorization, and direct URLs. Confirm QA and R2 stay private, and the default production Worker address and previews stay disabled.                                                             |
| Public requests              | Exercise hosted rate limits, request bounds, and the real Turnstile widget with its exact hostname and action. Check that failed verification leaves orders and stock unchanged.                                                   |
| Payments                     | Verify captured payments against the saved order, amount, and currency. Exercise invalid signatures, duplicate and delayed events, and expiry races. Use test credentials for QA.                                                  |
| Credentials and dependencies | Check GitHub secret scanning and push protection, scan reachable Git history, and review dependency advisories in the storefront and Studio.                                                                                       |
| Cost                         | Check shared R2 usage, confirm Workers Free, verify the edge rule ahead of checkout, and set a budget alert. Rehearse stopping media requests if usage spikes. Follow the [spend controls](decisions.md#public-traffic-and-spend). |
| Recovery                     | Run the signed-in hosted checkout and staff workflows. Rehearse deployment rollback and review what data is returned, logged, or sent to providers.                                                                                |

Private QA Access, R2 privacy, repository push protection, and local rate limiting have been checked. The dependency scan reported zero known advisories after applying the patched versions. The live Turnstile widget, public hostname rules, billing usage and budget alert, and signed-in hosted release checks remain open.

## Design

With the first shopper-facing feature, agree on the brand direction and capture it in `DESIGN.md`. Keep typography, color, spacing, photography, and interaction patterns consistent. Review the finished screen on a phone using realistic product names, prices, and images.

- Define a small type scale for headings, product names, prices, and details. Load the font files and weights we use.
- Set a consistent product-photo ratio and crop for each surface. Reserve image dimensions, serve sizes suited to the viewport, and lazy-load photos below the initial view. [Responsive images](https://web.dev/learn/design/responsive-images)
- Give each screen one clear primary action. Keep product photos, prices, and availability easy to scan. Use short copy that helps shoppers decide or act.
- Carry the same controls, wording, and feedback across the store. Give quick feedback for taps and let shoppers recover from errors without losing their selections.
- Review the browsing and checkout experience on a phone. Check that an eligible shopper can see the order total and choose either prepaid payment or cash on delivery. Verify both checkout paths separately.
