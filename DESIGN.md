# Nuverel design

## Direction

Clean editorial. Give product photography room and keep the controls quiet, familiar, and easy to scan. On mobile, show the product name and price close to the lead image. Use a clear primary action after size and color selection.

## Typography and color

- Start with Tailwind's system serif for page and product titles. Use system sans for prices, product details, navigation, and controls. Use a small type scale and keep body copy at a comfortable reading size.
- Start with `stone-50` for the canvas, `stone-950` for text and the primary action, and `stone-200` for subtle dividers. Keep labels readable and keyboard focus visible.
- Use the existing Tailwind spacing scale. Give related information tighter spacing and use larger gaps between sections.

## Photography

- Start with a portrait 4:5 crop for product cards and the lead gallery image. Keep framing and lighting consistent across products. Gallery images should show color, texture, fit, and details when the photos are available.
- Serve a size suited to the screen and reserve image space before it loads. Load the lead product image promptly. Lazy-load photos below the first screen.
- The first product page can use a sample tee and temporary photos. Replace them with the actual product photography before launch.

Use the [shared UI library](src/ui/) and follow the [code organization rules](AGENTS.md#code-organization) for implementation.
