# Nuverel design

## Direction

Clean editorial. Give product photography room and keep the controls quiet, familiar, and easy to scan. On mobile, show the product name and price close to the lead image. Use a clear primary action after size and color selection.

## Typography and color

- Use `font-display` for page and product titles and `font-body` for shopping controls, prices, and details. Reuse `PageTitle` and `Text` for their existing roles.
- Use the semantic roles from [the Tailwind theme](src/styles.css). Use `canvas` for page backgrounds, `media` behind photos, `ink` for primary text, and `line` for dividers. Use the `selected` and `on-selected` pair for selected controls.
- Use the existing Tailwind spacing scale. Give related information tighter spacing and use larger gaps between sections.

## Photography

- Use the original 2:3 framing for full-length gallery photos so the whole outfit stays visible. Use a consistent portrait crop for cards and check each crop against the garment. Show fit, the back, and fabric or embroidery details where available.
- Serve a size suited to the screen and reserve image space before it loads. Load the lead product image promptly. Lazy-load photos below the first screen.
- Keep the unprocessed photo library in `raw_assets/`. Use resized copies for the storefront.

## Responsive layout and controls

- Stack the gallery, product information, and purchase controls on small screens. Put the gallery and details side by side when both have room. Use viewport breakpoints for page layout and Tailwind container queries such as `@container` for shared components that need to adapt to the space they are placed in. [Tailwind responsive design](https://tailwindcss.com/docs/responsive-design)
- Give the gallery visible thumbnails and support swiping on touch screens. Keep every photo reachable by keyboard. [Baymard gallery research](https://baymard.com/research-articles/always-use-thumbnails-additional-images)
- For a size guide or other overlay, use the shared UI SDK primitive after checking focus on open, Escape dismissal, focus return, and reduced-motion behavior. [UI SDK popup guidance](https://ui-sdk.dev/docs/react/popups)
- Before shipping a page, check narrow phones, tablets, wide desktop, and widths between layout changes. Check keyboard and touch, browser zoom, long product names, sold-out options, and slow-loading images. Keep purchase controls visible and avoid page-level horizontal scrolling. [UI stress-testing bookmark](https://x.com/joshtriedcoding/status/2108518140472689055) · [WCAG reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)

Use the [generic UI library](src/lib/ui/) and follow the [code organization rules](AGENTS.md#code-organization) for implementation.
