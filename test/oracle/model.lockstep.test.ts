// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createModel, START, WORLD } from "../../src/model";
import { exact } from "./encode";
import { loadLegacyModel } from "./legacyModel";
import { playModel } from "./modelDriver";
import { modelPlans } from "./modelPlans";

const legacy = loadLegacyModel();
const port = { START, WORLD, M: createModel({ legacyCompat: true }) };

describe("TypeScript and legacy models run in lockstep", () => {
  it.each(modelPlans)("$id", (plan) => {
    expect(exact(playModel(port, plan))).toBe(exact(playModel(legacy, plan)));
  });
});
