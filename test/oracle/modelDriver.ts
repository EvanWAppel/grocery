import type { Decisions, ModelModule, Week, World } from "./legacyModel";
import type { ModelPlan } from "./modelPlans";

export interface ModelTrace {
  id: string;
  d: Decisions;
  w: World;
  byLoyal: { loyal: number; week: Week; next: Week; project: Week[] }[];
  settled: Week;
  reasons: Record<string, number>;
  run: Week[];
}

/** Every model output for one plan. Fresh objects go in, so the model can't leak state. */
export function playModel(mod: ModelModule, plan: ModelPlan): ModelTrace {
  const { M } = mod;
  const d = { ...mod.START, ...plan.d };
  const w = { ...mod.WORLD, ...plan.w };
  const byLoyal = [1, ...(plan.loyal ?? [])].map((loyal) => ({
    loyal,
    week: M.week({ ...d }, { ...w }, loyal),
    next: M.next({ ...d }, { ...w }, loyal),
    project: M.project({ ...d }, { ...w }, loyal, 8),
  }));
  const run: Week[] = [];
  let cd = { ...mod.START };
  let cw = { ...mod.WORLD };
  let loyal = 1;
  for (const seg of plan.run ?? []) {
    cd = { ...cd, ...seg.d };
    cw = { ...cw, ...seg.w };
    for (let q = 0; q < seg.quarters; q++) {
      const o = M.next({ ...cd }, { ...cw }, loyal);
      run.push(o);
      loyal = o.loyal as number;
    }
  }
  return {
    id: plan.id,
    d,
    w,
    byLoyal,
    settled: M.settled({ ...d }, { ...w }),
    reasons: M.reasons({ ...d }, { ...w }),
    run,
  };
}
