import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { legacyPath } from "../helpers/paths";
import { quantize } from "./encode";
import { pageScenarios } from "./pageScenarios";
import { playPage } from "./playPage";

const html = readFileSync(legacyPath, "utf8");

/**
 * Committed page goldens: per record, a hash of the quantized snapshot plus the headline
 * text, so a diff shows where a scenario went wrong. The lockstep in G4 compares in full.
 */
describe("legacy page matches its goldens", () => {
  it.each(pageScenarios.map((s) => [s.id, s] as const))("%s", async (_id, sc) => {
    const trace = playPage(html, sc);
    const lines = trace.records.map((r) => {
      const hash = createHash("sha256").update(quantize(r)).digest("hex").slice(0, 16);
      const head = r.markup.match(/id="bprofit">([^<]*)/)?.[1] ?? "?";
      return `${r.label}\t${hash}\t${head}`;
    });
    await expect(`${lines.join("\n")}\n`).toMatchFileSnapshot(`../golden/page/${sc.id}.tsv`);
  });
});
