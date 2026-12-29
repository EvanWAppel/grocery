# TASKS — grocery

`[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked.

All groups run **linear** (D-009). One branch and one PR per group, a fresh-context review
before each merge, and Evan merges each PR before the next group starts. Deadline: live by
Sunday 2026-12-27.

## G0 · Requirements
- [x] T-R01 Interview; PRD, TASKS and DECISIONS drafted 2026-12-25
- [x] T-R02 Import the artifact as `legacy/index.html` (frozen oracle)
- [x] T-R03 Switch `CLAUDE.md`/`AGENTS.md` toolchain rules from Python to TypeScript
- [x] T-R04 Create public `EvanWAppel/grocery`, protect `main`, auto-delete merged branches
- [x] T-R05 Fold in the PR #1 review: input properties in snapshots, quantized page goldens, raw style parsing, font family name (D-011), innerHTML style guard, page edge cases, unit-test tasks, storage-error exception (D-010), exact CSP, manual deploy fallback

## G1 · Scaffold
- [x] T-S01 pnpm + Vite + strict TS + Vitest (jsdom) + Biome; scripts `dev build test lint typecheck check`
- [x] T-S02 prek hooks: Biome, tsc, Vitest
- [x] T-S03 GitHub Actions CI; required check on `main` (added 2026-12-26 after CI ran green on PR #2)
- [x] T-S04 `project.toml` `[commands]` to pnpm, `deploy.host = "self"` with comment; Python ignores out, Node ignores in
- [x] T-S05 Pin Node (`.node-version`, `engines`) and pnpm; ES2022 target; `assetsInlineLimit: 0`; `cssMinify: false`

## G2 · Oracle
- [x] T-O01 Legacy SHA pin; model harness: extract `<script id="model">`, run in `node:vm` with the export shim
- [x] T-O02 Model plans: start, 6 presets, each lever at min/max, each checkbox, both worlds, a 40-quarter run with mid-run changes; `reasons` on each
- [x] T-O03 Page harness + boot contract shared by legacy and TS (classic scripts in jsdom's realm, stubs in `beforeParse`)
- [x] T-O04 Page scenarios: first boot (example store), each preset, slider drag (one undo per drag), each lever at min/max, checkboxes, run ×N up to 40, undo, start over, chart pointer move/down/leave, resize via the stub, reload with saved state, corrupted and partial saved state, narrow chart width; edge cases: losing plan, self-checkout 0% and >92%, three vans, queue cap, crate/fill clamps, one vs. several decision bars, all three trend headings
- [x] T-O05 Snapshot: `<header>`, `<main>`, `#bar` markup; every input's `.value`/`.checked`; style maps from raw strings (empty value fails); `localStorage`; numbers quantized to 9 sig. digits in committed goldens, exact in lockstep
- [x] T-O06 Record goldens; harness asserts legacy matches its own goldens
- [x] T-O08 Fold in the PR #3 review: combined and off-range cap plans, a record per `input`, chart offset, undo past 60, hover across a redraw, odd and junk saved state, integers exact in goldens, the page frame and errors in each record; 10 legacy mutants re-run, all caught but two (the staff-ability cap can't bind; no single step lands near the $50 bar threshold)
- [x] T-O07 Test that `**` stays native through Vitest's transform too (not just `vite build`), so the lockstep compares the same operations (PR #2 review)

## G3 · Model (test-first, against goldens)
- [x] T-M01 `src/model/`: `START`, `WORLD`, normal pdf/cdf, `week`, `pull`, `next`, `project`, `settled`, `reasons`; operation order preserved; `legacyCompat` option (D-005)
- [x] T-M02 Model lockstep test green on every plan
- [x] T-M03 Unit tests: start store matches its calibration (27.9% gross, 2.047391895% profit margin), `cdf` symmetry, `reasons` sums to the settled change

## G4 · UI (test-first, against goldens)
- [ ] T-U01 `src/styles.css` verbatim plus replacement classes; `index.html` shell
- [ ] T-U02 `src/content.ts`, `src/format.ts`, `src/state.ts` (save/load/`good`/undo)
- [ ] T-U03 Store drawing (`draw`), chart + tooltip
- [ ] T-U04 Render, events, boot; CSSOM writes for computed styles (D-006)
- [ ] T-U05 Unit tests: formatters, `good()`/save/load/undo cap, store drawing and chart renderers
- [ ] T-U06 Page golden test green on every scenario; CSS parity test; `innerHTML` setter guard (no `style=`)

## G5 · Launch polish
- [ ] T-P01 Self-host Archivo from `@fontsource-variable/archivo`'s `wdth` file, declared as family `Archivo` (D-011); build test: `@font-face` has `font-stretch 75% 100%`
- [ ] T-P02 Meta description, OG/Twitter meta, favicon; `og:image` from a hand-written SVG via `@resvg/resvg-js`
- [ ] T-P03 `public/_headers` per PRD; test against the allowlist
- [ ] T-P04 CSP guard test over `dist/`; also checks the built CSS is unminified and has no `data:` URIs (PR #2 review: the G1 test reads only the config)
- [ ] T-P05 `CONTENT-REVIEW.md` generator + freshness test → Evan ticks (D-007)

## G6 · Deploy
- [ ] T-L01 `wrangler.jsonc`: assets `./dist`, no script, `workers_dev`/`preview_urls` off; wrangler pinned; `wrangler dev` curl check of headers on `/`, `/assets/*`, `og.png`, 404
- [ ] T-L02 Evan connects Workers Builds and attaches `grocery.evanappel.me` (BLOCKED.md when ready); fallback: manual `pnpm build && npx wrangler deploy`
- [ ] T-L03 Evan checks the live page on a phone and a desktop
- [ ] T-L04 curl smoke test of the live domain; beacon injected; `*.workers.dev` closed
- [ ] T-L05 `project.toml` (`[deploy]`, `origin_urls_closed`), README; refresh the domain atlas
- [ ] T-L06 enki card PR; Evan merges
