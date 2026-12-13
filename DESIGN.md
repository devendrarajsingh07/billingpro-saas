# BillingPro Liquid Silk

One persistent SilkScene sits behind the router. Use frosted surfaces with a fine rim, clear gradients and no drop shadows for navigation, data and dialogs.

## Foundations

- Use the tokens in `client/src/index.css`. The canvas is #f6f6fb in light mode and #100e1d in dark mode. Panels use `--bg-card`. Body text uses `--text`, with `--text-muted` for supporting copy.
- ThemeContext applies `.dark` on the document and saves the choice under `bp_theme`. Tailwind dark variants use the same selector.
- Use Inter with system fallbacks, 13–14 px body text, 24 px page titles and tabular figures. Keep 16 px between dashboard sections and 24 px around desktop pages.
- Use Lucide icons with text or an accessible name. Primary actions use violet on white surfaces and white on silk.

## Dashboard

The dashboard uses the navigation dialog at all widths. The floating toolbar and a single analytics panel share a translucent surface, a fine border and no drop shadows. The Overview, Rankings and Ledger views share shadcn tabs and separator components in `client/src/components/vision-ui`. The SVG plots, status ring and ranking meters use the existing dashboard response. Keep sample figures out of the application.

SilkScene loads Three.js on demand. A WebGL2 plane renders procedural folds in a single pass with no history buffer. The loop follows display refresh, scales its drawing buffer based on sustained frame times up to 3.2 million pixels, pauses on hidden tabs and uses a static gradient when reduced motion is enabled or WebGL is unavailable. Browser and driver settings determine hardware acceleration. Keep navigation and charts accessible as DOM and SVG elements.

## Layout

MainLayout uses the same navigation dialog at every width. The drawer closes on navigation, backdrop click, Escape or the close button. Ctrl+K or Command+K focuses workspace search.

Login and registration pair the original feature banner and looping example invoice feed with a glass form over the shared gradient. Below 960 px wide or 610 px tall, and on recovery routes, AuthLayout centers the form alone. The invoice feed stops with reduced motion. Keep OAuth and two-factor controls in the auth pages.

Use the page banner for the page heading, supporting copy and actions. PageMetrics accepts an array of label and value pairs. Count the rows already loaded for the active view. Never present a page count as a workspace total.

Keep the outer viewport fixed with adaptive gutters. Long content scrolls inside the available panel. Tables use sticky headings and labeled rows through 1024 px. Set data-label on each data cell to match its column heading. Use the shared Modal portal to keep the header and actions available when its body overflows.

## Review checklist

Check light and dark at desktop and phone widths. Test the drawer, keyboard search, sign-in, customer edits, stock adjustments, invoice totals, payments and sign-out against isolated records. Check that the page stays within the viewport and wide tables scroll independently.
