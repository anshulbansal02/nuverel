# Nuverel design

## Direction

Clean editorial. Give product photography room and keep the controls quiet, familiar, and easy to scan. On mobile, show the product name and price close to the lead image. Use a clear primary action after size and color selection.

## Typography and color

- Use `font-display` for page and product titles and `font-body` for shopping controls, prices, and details. Reuse `PageTitle` and `Text` for their existing roles.
- Use the semantic roles from [the Tailwind theme](src/styles.css). Use `canvas` for page backgrounds, `media` behind photos, `ink` for primary text, and `line` for dividers. Use the `selected` and `on-selected` pair for selected controls.
- Use `control` for outlines that identify inputs and other controls. Check those outlines, selected states, and focus indicators for at least 3:1 contrast against adjacent colours. [Non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- Use the existing Tailwind spacing scale. Give related information tighter spacing and use larger gaps between sections.
- Use Lucide for storefront icons through the generic UI library. Give icon buttons accessible names.

## Photography

- Use the original 2:3 framing for full-length gallery photos so the whole outfit stays visible. Use a consistent portrait crop for cards and check each crop against the garment. Show fit, the back, and fabric or embroidery details where available.
- Serve a size suited to the screen and reserve image space before it loads. Load the lead product image promptly. Lazy-load photos below the first screen.
- Keep the unprocessed photo library in `raw_assets/`. Use resized copies for the storefront.

## Responsive layout and controls

- Stack the gallery, product information, and purchase controls on small screens. Put the gallery and details side by side when both have room. Use viewport breakpoints for page layout and Tailwind container queries such as `@container` for shared components that need to adapt to the space they are placed in. [Tailwind responsive design](https://tailwindcss.com/docs/responsive-design)
- Give the gallery visible thumbnails and support swiping on touch screens. Keep every photo reachable by keyboard. [Baymard gallery research](https://baymard.com/research-articles/always-use-thumbnails-additional-images)
- For a size guide or other overlay, use the shared UI SDK primitive after checking focus on open, Escape dismissal, focus return, and reduced-motion behavior. [UI SDK popup guidance](https://ui-sdk.dev/docs/react/popups)
- Before shipping a page, check narrow phones, tablets, wide desktop, and widths between layout changes. Check keyboard and touch, browser zoom, long product names, sold-out options, and slow-loading images. Keep purchase controls visible and avoid page-level horizontal scrolling. [UI stress-testing bookmark](https://x.com/joshtriedcoding/status/2108518140472689055) · [WCAG reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)

## Interaction and feedback

- Use labels that name the shopper's goal, such as “Track order” and “Returns & refunds.” Show the price, availability, and relevant delivery or payment limits where shoppers decide. Put secondary details such as fabric care behind a clearly labeled control.
- Show available content early and reserve space for late content. Keep loading feedback where the action happens. If a photo or optional section fails, keep the rest usable. If an action stalls or fails, keep the shopper's input and offer a clear way to continue.
- Use optimistic updates only for reversible actions. Restore the previous state and explain what happened if an update fails. Wait for authoritative confirmation before claiming a payment succeeded or an order was placed.
- Confirm meaningful actions briefly and accessibly. Respect reduced motion and keep controls responsive during feedback. Give touch controls generous hit areas and make accidental changes easy to undo where practical.

Use the [generic UI library](src/lib/ui/) and follow the [code organization rules](AGENTS.md#code-organization) for implementation.

## UI review

Read and apply the full [LLM UI Smells & How to Avoid Them](docs/LLM_UI_SMELLS.md) guide when designing and reviewing shopper or admin UI. Review the changed screen and its loading, empty, error, and success states where applicable. [Pinned source](https://gist.githubusercontent.com/birep/bb865b2799d3f86d55fde62d7911afbb/raw/3a763f1c06cd710e21c7d5966256ac6ac8809e2c/LLM_UI_SMELLS.md)
