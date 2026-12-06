# Project instructions

Read [launch scope](docs/launch-scope.md), [decisions](docs/decisions.md), and the [development workflow](docs/development-workflow.md) before implementing a feature. Follow `DESIGN.md` once the visual direction is recorded.

- Work on one agreed feature at a time. Describe what the shopper or store owner should be able to do before implementing it.
- Use official CLI generators for scaffolding and tool setup where available. Review generated files and keep what the project uses.
- Use Trenzura for behavior reference. Choose this project's technology and patterns based on its own requirements and official docs.
- Use established components and patterns. Keep code easy to read and introduce abstractions when they simplify existing code.
- Target $0 in recurring technology costs. Surface provider limits and expected charges before making commitments.
- Run `pnpm verify` and exercise changed behavior through its normal entry point. Use known inputs and report what was verified and any gaps.
- Add automated tests only for a specific, important failure the existing checks would miss. Assert behavior that matters to shoppers or store operators.
