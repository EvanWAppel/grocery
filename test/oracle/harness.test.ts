import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { legacyPath } from "../helpers/paths";
import { quantize, quantizeText } from "./encode";
import { legacyModelSource } from "./legacyModel";
import { PRESETS, RANGES } from "./modelPlans";
import { Page, STATIC_STYLES, splitStyle } from "./page";
import { pageScenarios } from "./pageScenarios";
import { type PageTrace, playPage } from "./playPage";

const html = readFileSync(legacyPath, "utf8");

describe("the oracle", () => {
  it("is the imported artifact, unedited", () => {
    // Pinned at import (version 1798229426-40c2). Never edit legacy/index.html (D-002).
    const sha = createHash("sha256").update(html).digest("hex");
    expect(sha).toBe("a9db37bdca3c7c69f4ccb02eca731b355c49f7c4f915ae090713403d77bc4ce2");
  });

  it("has the model block and one UI script, and nothing else inline", () => {
    const scripts = [...html.matchAll(/<script([^>]*)>/g)].map((m) => m[1]);
    expect(scripts).toEqual([' id="model"', ""]);
    expect(legacyModelSource()).toContain("const M = (() => {");
  });

  it("agrees with the harness on lever ranges and presets", () => {
    const levers = [...html.matchAll(/\{k:'(\w+)', n:'[^']*', min:(-?\d+), max:(\d+)/g)];
    expect(Object.fromEntries(levers.map((m) => [m[1], [Number(m[2]), Number(m[3])]]))).toEqual(
      RANGES,
    );
    const block = html.match(/const PRESETS = \[([\s\S]*?)\]\];/)?.[1] ?? "";
    const objs = [...block.matchAll(/', (\{[^}]*\}), '/g)].map((m) =>
      JSON.parse((m[1] ?? "").replace(/(\w+):/g, '"$1":')),
    );
    expect(objs).toEqual(PRESETS.map(([, d]) => d));
  });

  it("lists only fixed styles that legacy really writes", () => {
    for (const s of Object.keys(STATIC_STYLES)) expect(html).toContain(`style="${s}"`);
  });
});

describe("encoders", () => {
  it("rounds long numbers in text to 9 significant digits and leaves short ones alone", () => {
    expect(quantizeText('d="M50 123.45678901234H600"')).toBe('d="M50 123.456789H600"');
    expect(quantizeText("$43,504 2.1% 0.5 -0.000123456789012")).toBe(
      "$43,504 2.1% 0.5 -0.000123456789",
    );
  });

  it("tags -0 and non-finite numbers instead of losing them", () => {
    expect(quantize({ a: -0, b: Number.NaN, c: 1 / 3 })).toBe(
      '{\n "a": "#-0",\n "b": "#NaN",\n "c": 0.333333333\n}',
    );
  });

  it("splits raw styles and rejects a declaration without a colon", () => {
    expect(splitStyle("left:50%;width:12%;background:var(--up)")).toEqual([
      ["left", "50%"],
      ["width", "12%"],
      ["background", "var(--up)"],
    ]);
    expect(() => splitStyle("color red")).toThrow(/unparseable/);
  });

  it("fails loudly when jsdom drops a style value, instead of comparing two empty maps", () => {
    const page = new Page({
      html: '<header style="color:notacolor"></header><main></main><div id="bar"></div>',
    });
    try {
      expect(() => page.record("x")).toThrow(/dropped/);
    } finally {
      page.close();
    }
  });

  it("keeps ** native under Vitest's transform, as vite build does (T-O07)", () => {
    const pow = (a: number, b: number) => a ** b;
    expect(pow.toString()).toContain("**");
    expect(pow.toString()).not.toContain("Math.pow");
  });
});

describe("page scenarios reach the edge cases (T-O04)", () => {
  let traces: PageTrace[];
  beforeAll(() => {
    traces = pageScenarios.map((s) => playPage(html, s));
  }, 120_000);
  const all = () => traces.flatMap((t) => t.records);
  const some = (f: (m: string) => boolean) => all().some((r) => f(r.markup));
  const count = (m: string, re: RegExp) => (m.match(re) ?? []).length;

  it("a losing plan: red tags and 'You lose'", () => {
    expect(some((m) => m.includes("You lose"))).toBe(true);
    expect(some((m) => m.includes('<b style="color: var(--down)">'))).toBe(true);
  });
  it("self-checkout at 0% and with no staffed lanes", () => {
    expect(some((m) => m.includes("No self-checkout"))).toBe(true);
    expect(some((m) => m.includes("Self-checkout: 95%") && count(m, /h96v56h-96z/g) === 0)).toBe(
      true,
    );
    expect(some((m) => m.includes("Self-checkout: 92%") && count(m, /h96v56h-96z/g) === 1)).toBe(
      true,
    );
  });
  it("three delivery vans and a full queue", () => {
    expect(some((m) => count(m, /h62v44H0z/g) === 3)).toBe(true);
    expect(some((m) => count(m, / 3(?:26|32)\)"/g) === 9)).toBe(true);
  });
  it("one decision bar alone, and several with 'All together'", () => {
    expect(some((m) => count(m, /class="row"/g) === 1 && !m.includes("All together"))).toBe(true);
    expect(some((m) => m.includes("All together"))).toBe(true);
    expect(some((m) => m.includes("Nothing has changed yet"))).toBe(true);
  });
  it("all three trend headings", () => {
    for (const h of [
      "Profit holds steady",
      "Profit builds as customers return",
      "Profit fades as customers drift away",
    ])
      expect(some((m) => m.includes(h))).toBe(true);
  });
  it("Run disabled at 40 quarters, and a forecast tooltip on both sides of the cursor", () => {
    expect(some((m) => /id="run"[^>]*disabled/.test(m))).toBe(true);
    expect(some((m) => m.includes("(forecast)</b>") && /id="tip" style="[^"]*left/.test(m))).toBe(
      true,
    );
    const lefts = new Set(
      all().flatMap((r) => r.markup.match(/id="tip" style="left: (\d+)px/)?.[1] ?? []),
    );
    expect(lefts.size).toBeGreaterThan(3);
  });
  it("live input properties differ from the markup's defaults", () => {
    expect(all().some((r) => r.inputs.price?.value === "-10")).toBe(true);
    expect(all().some((r) => r.inputs.doors?.checked)).toBe(true);
  });
  it("a reload restores the saved state, and bad saved state falls back to the example store", () => {
    const reload = traces.find((t) => t.id === "reload")?.records ?? [];
    const at = (l: string) => reload.find((r) => r.label === l);
    expect(at("6:reload")?.markup).toBe(at("5:check")?.markup);
    const boot = traces.find((t) => t.id === "boot")?.records[0]?.markup;
    for (const id of ["storage-corrupt", "storage-partial", "storage-nonfinite"])
      expect(traces.find((t) => t.id === id)?.records[0]?.markup).toBe(boot);
  });
});
