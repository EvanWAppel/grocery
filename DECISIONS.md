# DECISIONS — the Ledger

The durable *why*. One entry per decision with a **real trade-off** — what was chosen, what was rejected, and why. Append-only; newest at the bottom. The agent drafts the entry; the human confirms it.

> Entries D-001 to D-009 come from the 2026-12-25 interview; D-010 and D-011 from the PR #1 review. Choices made by Evan in the interview 2026-12-25; entries await his confirmation of the wording.

## D-001 · 2026-12-25 · Rebuild in TypeScript with the traffic-jam stack
**Chose:** a faithful rewrite to Vite + vanilla strict TypeScript, with pnpm, Vitest + jsdom, Biome, `tsc --noEmit` and prek.
**Rejected:** npm + ESLint (interior-design, power-mix); a framework; the portfolio's Python defaults.
**Why:** the model and renderers become testable pure modules, and the stack matches federal-budget, traffic-jam, consumer-credit and superfund. Overrides the uv/pytest/ruff/ty rules for this project only.

## D-002 · 2026-12-25 · Golden master against the frozen legacy page
**Chose:** keep the artifact as `legacy/index.html` (SHA-pinned), run its model block in `node:vm`, boot the page in jsdom over scripted scenarios, and require the TS build to match both.
**Rejected:** strict byte parity of markup and CSS (interior-design D-005), which would forbid the CSP and font changes; a loose rewrite with unit tests only.
**Why:** "faithful" needs an oracle, and the model's quirks aren't hand-computable. The model is deterministic, so no seed is needed. Cost: jsdom needs layout stubs for the chart.

## D-003 · 2026-12-25 · Exact lockstep, quantized golden files
**Chose:** TS and legacy run side by side on the same machine and compare floats exactly. Committed golden files hash numbers rounded to 9 significant digits.
**Rejected:** exact committed goldens.
**Why:** the model uses `**` and `Math.exp`, which drifted by an ulp between macOS arm64 and Linux x64 in traffic-jam (its D-009). Decided up front here instead of after a red CI. Trade-off: a drift across a rounding boundary could still flip one golden; the lockstep stays exact.

## D-004 · 2026-12-25 · v1 departures from the artifact
**Chose:** drop `window.claude.hot` and the `claude:search` meta; self-host Archivo; add meta description, OG/Twitter meta, `og:image`, favicon; Cloudflare Web Analytics by zone injection.
**Rejected:** a byte-faithful port.
**Why:** the hooks served only the artifact runtime and `localStorage` persistence stays. Self-hosting removes the only third-party request. Goldens exclude the head changes.

## D-005 · 2026-12-25 · Bugs the port finds: fix, log, keep out of the oracle
**Chose:** each fix gets a DECISIONS entry Evan confirms and a unit test. Model fixes branch on `legacyCompat`; golden runs pass `true`.
**Rejected:** bug-for-bug faithfulness with fixes deferred.
**Why:** same rule as traffic-jam D-005/D-008. Cost: legacy branches stay in production code, one per fix.

## D-006 · 2026-12-25 · Strict CSP, no `'unsafe-inline'`
**Chose:** computed styles (slider start mark, decision bars, red loss figures) written through the CSSOM after markup is built; fixed ones become classes. Goldens record `style` as property maps; a CSS parity test guards the classes.
**Rejected:** `'unsafe-inline'` in `style-src` to keep the markup closer to legacy.
**Why:** CSP blocks parser-inserted `style=` (including from `innerHTML`) but not CSSOM writes, so the rendered result is identical. Cost: render code writes styles in a second pass.

## D-007 · 2026-12-25 · Content review via CONTENT-REVIEW.md
**Chose:** a generated checklist of every cited figure in the copy, every model constant the method table states as fact, and all 22 source links. Evan ticks rows before the domain goes on; a test keeps it current.
**Rejected:** porting verbatim with spot-checks only (consumer-credit D-004).
**Why:** the page is mostly cited claims, and the agent doesn't judge facts. Cost: a launch gate on Evan's time.

## D-008 · 2026-12-25 · Assets-only Worker; the custom domain is the only URL
**Chose:** Workers Builds on merge to `main`; `workers_dev: false`, `preview_urls: false`; Evan attaches `grocery.evanappel.me` in the dashboard. `project.toml` uses `deploy.host = "self"` with a comment.
**Rejected:** workers.dev and PR previews on with the domain in `routes` (interior-design); Vercel (DNS is on Cloudflare); `"cloudflare-workers"` (fails the `_system` enum).
**Why:** one address, nothing stray to close later, matching federal-budget and traffic-jam D-012. Cost: no preview links; changes are checked locally with `wrangler dev` + curl, and merging is deploying, so CI is a required check.

## D-009 · 2026-12-25 · Linear groups, one PR each, merged before the next
**Chose:** one branch and PR per group, a fresh-context review before each merge, and Evan merges each before the next group starts.
**Rejected:** stacked PRs (traffic-jam needed careful in-order merging); worktree fan-out.
**Why:** the oracle → model → UI chain is sequential and shares files. Cost: the schedule waits on each merge.

## D-010 · 2026-12-25 · Storage errors stay non-fatal, but are logged
**Chose:** keep legacy's behavior when `localStorage` throws (private mode, quota, blocked storage): the page still boots and saving is skipped. Each catch logs with `console.debug`.
**Rejected:** letting the error propagate, as the house rule "do not hide or wrap errors" would have it.
**Why:** an unavailable store is an expected browser condition, not a bug, and a blank page would be worse than an unsaved one. This is the only exception to the rule, and it covers only these two calls (legacy lines 352, 468).

## D-011 · 2026-12-25 · Self-hosted font declared as family `Archivo`
**Chose:** a hand-written `@font-face` named `Archivo` pointing at `@fontsource-variable/archivo`'s `wdth` file, with `font-stretch: 75% 100%` and `font-weight: 100 900`. A build test checks those descriptors.
**Rejected:** importing the package's CSS, which registers `"Archivo Variable"` and makes the verbatim stylesheet (which asks for `Archivo`) fall back to Helvetica or Arial; editing the stylesheet's font stacks.
**Why:** the stylesheet stays verbatim, and the `wdth` axis keeps `font-stretch:78%` on the headings working. jsdom can't see fonts, so only the build test and Evan's eye check guard this.
