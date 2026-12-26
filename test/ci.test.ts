// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import viteConfig from "../vite.config";
import { root } from "./helpers/paths";

const read = (p: string) => readFileSync(resolve(root, p), "utf8");
const pkg = JSON.parse(read("package.json"));
const ci = read(".github/workflows/ci.yml");

describe("toolchain pins", () => {
  it("pins pnpm exactly once, in packageManager", () => {
    // Workers Builds and pnpm/action-setup both read packageManager; a second pin lets them disagree.
    expect(pkg.packageManager).toMatch(/^pnpm@\d+\.\d+\.\d+$/);
    expect(pkg.devEngines).toBeUndefined();
    expect(ci).not.toMatch(/^\s+version:/m);
  });

  it("pins Node once, the same in .node-version and engines", () => {
    // Goldens compare floats exactly, so CI and Workers Builds must run the V8 that recorded them.
    expect(pkg.engines.node).toBe(read(".node-version").trim());
  });

  it("runs on the pinned Node, so goldens are never recorded on another V8", () => {
    expect(process.versions.node).toBe(read(".node-version").trim());
  });

  it("lets setup-node read only .node-version", () => {
    // A node-version: key would override node-version-file and slip past the pin.
    expect(ci).toMatch(/node-version-file: \.node-version/);
    expect(ci).not.toMatch(/node-version:/);
  });

  it("pins every action to a full commit SHA", () => {
    const uses = [...ci.matchAll(/uses: (\S+)/g)].map((m) => m[1]);
    expect(uses.length).toBeGreaterThan(0);
    for (const u of uses) expect(u).toMatch(/@[0-9a-f]{40}$/);
  });
});

describe("build settings", () => {
  // Each one guards a PRD requirement: native `**`, verbatim CSS, no data: URIs under the CSP.
  it("targets es2022, ships CSS unminified and never inlines assets", () => {
    expect(viteConfig.build?.target).toBe("es2022");
    expect(viteConfig.build?.cssMinify).toBe(false);
    expect(viteConfig.build?.assetsInlineLimit).toBe(0);
  });
});
