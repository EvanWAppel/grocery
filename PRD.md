# PRD — grocery

**Status:** drafted from the Requirements interview, 2026-12-25. **Target:** live at
`https://grocery.evanappel.me` by Sunday 2026-12-27.

## What it is

A business simulator of one supermarket. The reader manages a store that takes about $668,000 a
week and keeps about 2 cents of each sales dollar. Eight sliders (shelf prices, store brands,
fresh share, fresh ordering, staff hours, pay, self-checkout, online orders) and three
checkboxes (refrigerator doors, a rival supercenter, a supplier cost jump) drive a small model.
The page answers at once: an illustrated store (shelves, fresh crates, checkout lanes, kiosks,
delivery vans, the queue), five headline tags, a receipt of where each $100 goes, a profit
chart over past and forecast quarters, and a bar chart splitting the change in profit between
decisions. The reader can run up to 40 quarters, undo, start over, or load six presets. Six
explainer cards, a model-assumptions table and 22 numbered sources follow.

The page exists as a claude.ai artifact ("Grocery store simulator", `AGL4yoPro1NEuViCemMF7i`,
version `1798229426-40c2`), imported unchanged as `legacy/index.html`: one 49 KB file with the
CSS, a pure model block (`<script id="model">`) and a UI script inline. This project rebuilds
it as a TypeScript codebase without changing what a reader sees.

## Goals

1. **Faithful port.** The rebuilt page matches the artifact's controls, presets, numbers, store
   drawing, receipt, chart and tooltip, decision bars, quarter log, method table, sources,
   undo/reset/run, saved state, dark mode and mobile layout.
2. **Proof of faithfulness.** The legacy page is the oracle (D-002). The model is
   deterministic, so it needs no seed: a harness runs legacy `M` and the TS model side by side
   over a fixed set of plans and compares every output exactly. A second harness boots both
   pages in jsdom and compares the rendered page after each scripted action.
3. **Real unit tests.** The model, formatters, state/undo and renderers live in pure
   TypeScript modules that run without a browser.
4. **Content gate.** `CONTENT-REVIEW.md` lists every cited figure, model constant stated as
   fact, and source link. Evan ticks it before the domain goes on (D-007).
5. **Shipped.** Served as Cloudflare Workers static assets at the subdomain, with HTTPS, a
   strict CSP, social previews and cookieless analytics. A card on evanappel.me follows launch.

## Non-goals (v1)

- New levers, retuned model constants, new copy or a redesign. Bugs the port uncovers may be
  fixed, each logged in `DECISIONS.md` and kept out of the goldens (D-005).
- Making the model more realistic. "How the model works" stands as written.
- Shareable URLs, accounts, server-side code.

## Users

Curious general readers arriving from a shared link, on phones as often as desktops.

## Functional requirements

Carried over from the artifact unchanged:

| Area | Behavior |
|---|---|
| Model | `START`, `WORLD`, `M.week/next/project/settled/reasons`: quarterly loyalty dynamics, staffing fixed point, fresh newsvendor terms, shrink, labor, energy, cards, delivery, rent |
| Controls | 8 range sliders in three groups, 3 checkboxes, 6 presets with `aria-pressed`, per-lever live "now" line and cited "why" text |
| Header | Dek with the opening line for the example store (+10% prices), five tags (profit red when negative) |
| Store picture | Two SVG rooms: shelves with gaps and store-brand packs, fresh crates with spoiled/missing fruit, kiosks, lanes, queue, vans; captions |
| Receipt | Where $100 goes: 8 cost rows, you vs. at start, keep/lose total |
| Chart | SVG weekly profit: solid past, dotted 8-quarter forecast, axis steps, hover/pointer tooltip, resize via `ResizeObserver` |
| Decisions | Shapley-style split of settled profit change (first-to-last and last-to-first average), bars ≥ $50, "All together" row |
| Log | Per-quarter table inside `<details>` |
| Bar | Sticky footer: profit, quarter note, Undo, Start over, Run the quarter (disabled at 40) |
| Persistence | Whole state saved to `localStorage` under `grocery-sim-1`, validated by `good()` on load; undo stack capped at 60 |
| Layout | Breakpoints at 940 px and 640 px; light and dark via `light-dark()` and `data-theme` |

Changes from the artifact, all chosen in the interview (D-004, D-006):

- Drop the `window.claude.hot` hooks and the `claude:search` meta; boot straight from
  `localStorage`.
- Self-host Archivo (variable width and weight) with `@fontsource` instead of Google Fonts.
- Add a meta description, Open Graph and Twitter meta, an `og:image` and a favicon.
- Cloudflare Web Analytics by zone injection on the custom domain; no snippet in the page.
- No parser-inserted `style=` attributes, so the CSP needs no `'unsafe-inline'`. Computed
  values (the slider start mark `--s`, the bar widths, red loss figures) are written through the
  CSSOM after the markup is built; fixed ones (the method note's margin, the "All together"
  rule, the SVG lane number's fill) become classes.

## Technical approach

- **Stack:** Vite + vanilla strict TypeScript, pnpm, Vitest (jsdom for DOM tests), Biome,
  `tsc --noEmit`, prek. No UI framework. Versions match traffic-jam.
- **Layout:**
  - `legacy/index.html`: the artifact, frozen and SHA-pinned. The oracle; never edited.
  - `src/model/`: `START`, `WORLD`, the model functions. No DOM.
  - `src/content.ts`: `LEVERS`, `CHECKS`, `PRESETS`, `METHOD`, `SOURCES`, `NAMES`, ported verbatim.
  - `src/format.ts`: `pct`, `usd`, `big`, `sgn`, `chg`.
  - `src/state.ts`: state, `good()`, save/load, undo.
  - `src/ui/`: store drawing, chart, render, events, boot.
  - `src/styles.css`: the artifact's CSS verbatim, plus the replacement classes.
  - `test/golden/`: recordings taken from the legacy page.
- **Model oracle.** The harness reads `<script id="model">` from `legacy/index.html`, runs it in
  `node:vm` with `;({START, WORLD, M})` appended, and calls the same functions on the TS model.
  Plans: the start store, each preset, each lever at its min and max, each checkbox, the
  inflation and rival worlds, and a 40-quarter run with mid-run changes. Outputs of `week`,
  `next`, `project`, `settled` and `reasons` must match exactly in the lockstep run (same
  machine). Committed golden files hash numbers rounded to 9 significant digits, because V8's
  `**` and `Math.exp` can differ by an ulp across platforms (traffic-jam D-009). The model uses
  both, so this is decided up front (D-003).
- **Page oracle.** One jsdom harness boots both pages under the same stubs, installed in
  `beforeParse`: `clientWidth` on `#chart`, `getBoundingClientRect`, `offsetWidth` on `#tip`,
  `ResizeObserver`, a real URL for `localStorage`. The TS page is bundled to an inlined IIFE so
  both run as classic scripts in jsdom's realm (federal-budget's boot contract). Each scenario
  is a script of actions (slider input/change, checkbox, preset, run, undo, reset, pointer on
  the chart, reload with saved state, corrupted saved state). After each step it snapshots
  `<header>`, `<main>` and `#bar`, with `style` attributes recorded as property maps so CSSOM
  writes match legacy's inline styles, plus the saved `localStorage` value.
- **Hosting:** a Cloudflare Worker serving `dist/` as static assets, no Worker script,
  connected through Workers Builds; `main` deploys to production. `workers_dev` and
  `preview_urls` off; Evan attaches `grocery.evanappel.me` in the dashboard (D-008). No API
  token in the repo. `public/_headers`: CSP `default-src 'none'`, self plus the analytics
  beacon script, `connect-src 'self'`; HSTS, nosniff, referrer policy, COOP,
  `frame-ancestors 'none'`; immutable `/assets/*`.
- **CSP guard.** A test over `dist/` fails on inline `<script>`/`<style>`, `style=` or `on*=`
  attributes, and `data:` URLs. Vite `assetsInlineLimit: 0`.
- **CSS:** shipped unminified (`build.cssMinify: false`), as traffic-jam and consumer-credit
  found the minifier reorders shorthands.
- **Node:** pinned in `.node-version` and `engines`; `tsconfig` targets ES2022 so `**` is never
  downleveled.
- **CI:** GitHub Actions runs lint, typecheck, test and build; a required check on `main`.

## Data

No external data at runtime. Every figure is already in the artifact's code and copy, and is
ported verbatim. The agent does not judge the figures; `CONTENT-REVIEW.md` lists them for Evan.

## Definition of done

- [ ] Model lockstep and goldens green.
- [ ] Page goldens green across every scripted scenario.
- [ ] Unit tests, Biome and `tsc` green; prek installed; CI required on `main`.
- [ ] `CONTENT-REVIEW.md` ticked by Evan.
- [ ] `https://grocery.evanappel.me` serves the build over HTTPS (curl: 200, title, headers,
      fonts and assets from self, beacon injected).
- [ ] Evan has looked at the live page on a phone and a desktop.
- [ ] `project.toml`, README and the domain atlas updated; enki card PR opened.
