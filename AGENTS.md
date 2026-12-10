# Project instructions

Read the [roadmap](docs/roadmap.md), [launch scope](docs/launch-scope.md), [decisions](docs/decisions.md), and [development workflow](docs/development-workflow.md) before implementing a feature. Follow [DESIGN.md](DESIGN.md) for shopper-facing changes.

- Follow the [delivery cadence](docs/development-workflow.md#delivery-cadence). Agree on the outcome, then build up to five related slices one at a time before a combined QA pass and review.
- Use official CLI generators for scaffolding and tool setup where available. Review generated files and keep what the project uses.
- Use Trenzura for behavior reference. Choose this project's technology and patterns based on its own requirements and official docs.
- Use established components and patterns. Keep code easy to read and introduce abstractions when they simplify existing code.
- Target $0 in recurring technology costs. Surface provider limits and expected charges before making commitments.
- Keep automated PR checks running. During batch QA, run `pnpm verify` on the candidate and exercise changed behavior through its normal entry point with known inputs. Report results and gaps.
- Add automated tests only for a specific, important failure the existing checks would miss. Assert behavior that matters to shoppers or store operators.
- Apply the [UI review rules](DESIGN.md#ui-review) to every changed screen and component, including admin. Use them during design and verify the changed surface before shipping.

## Code organization

- `src/routes/` owns URLs, route metadata, loading, and page composition. Keep reusable component definitions out of route files.
- `src/features/<feature>/` owns domain rules, data access, and workflows. Keep compositions used by one feature or a few related pages at that scope.
- `src/config/runtime.server.ts` owns server configuration and hosting bindings. See [environment configuration](docs/development-workflow.md#environment-configuration).
- `src/ui/` owns storefront components shared across unrelated pages. These can compose generic primitives and use feature data.
- `src/lib/ui/` owns domain-free primitives and their variants. Keep this layer independent of features, shared storefront UI, and routes. Add a primitive when a design calls for it. Check the [UI SDK Sink](https://ui-sdk.dev/sink) and the component docs for a suitable primitive before building interaction code.
- Before using UI SDK, follow the project `ui-sdk` skill when available and read `node_modules/@ui-sdk/react/docs/llms.txt` and the installed component docs. For a new primitive, also find the relevant sections of `node_modules/@ui-sdk/react/docs/core.md` and read `node_modules/@ui-sdk/react/docs/rendering.md`.
- Keep semantic Tailwind tokens in `src/styles.css` and apply them through utilities in `src/lib/ui/`. Use CVA for named component variants. SDK components may emit behavior-related inline styles inside that library. App-authored inline styles, ad hoc classes, and arbitrary properties are forbidden.
- Keep categories, products, prices, and other operator-managed data in their owning data source. Select fixture data at server loading boundaries in local development. Use message IDs for UI copy, including accessible labels.
- Follow the [data ownership rules](docs/commerce-design.md#ownership) when adding editable content or settings. Keep editorial content in Sanity and commerce rules in D1 through the private admin.
