# Development workflow

1. The owner describes what they need. Codex asks one focused question at a time and suggests options when a choice matters.
2. Agree on the expected behavior and how to verify it. Update the [launch scope](launch-scope.md) and [decisions](decisions.md) as needed.
3. Codex implements the feature in a small change and runs the relevant checks. For a customer-facing change, verify the flow through the storefront.
4. Codex reports the result and handles Git and deployment within the agreed scope. Then we pick the next feature.

## Verification harness

Set up the baseline checks at bootstrap. Verify features against observable acceptance criteria as we build them.

- Pin runtime and tool versions, commit the dependency lockfile, and use the same commands for type checking, linting, and production builds locally and in CI.
- Verify changed shopper behavior in the browser with known data and explicit expected outcomes. Check the first deployable build against free-tier limits.
- Add an automated test only when we can name the important failure it would catch and the baseline checks would miss. Assert an observable outcome or a business rule. Use isolated inputs and fixed external responses where appropriate.
- Review a proposed test by asking what realistic mistake would make it fail. Skip assertions about internal calls or markup details unless those details are part of the public contract.

## Design

With the first shopper-facing feature, agree on the brand direction and capture it in `DESIGN.md`. Keep typography, color, spacing, photography, and interaction patterns consistent. Review the finished screen on a phone using realistic product names, prices, and images.

- Give each screen one clear primary action. Keep product photos, prices, and availability easy to scan. Use short copy that helps shoppers decide or act.
- Carry the same controls, wording, and feedback across the store. Give quick feedback for taps and let shoppers recover from errors without losing their selections.
- Review the browsing and checkout experience on a phone. Check that an eligible shopper can see the order total and choose either prepaid payment or cash on delivery. Verify both checkout paths separately.
