// @vitest-environment node
import { describe, expect, it } from "vitest";
import { quantize } from "./encode";
import { loadLegacyModel } from "./legacyModel";
import { playModel } from "./modelDriver";
import { modelPlans } from "./modelPlans";

const legacy = loadLegacyModel();

describe("legacy model matches its goldens", () => {
  it.each(modelPlans.map((p) => [p.id, p] as const))("%s", async (_id, plan) => {
    const trace = playModel(legacy, plan);
    await expect(`${quantize(trace)}\n`).toMatchFileSnapshot(`../golden/model/${plan.id}.json`);
  });
});
