import type { Decisions, World } from "./legacyModel";

/**
 * Plans the model oracle runs (PRD "Model oracle", TASKS T-O02). Lever ranges and presets are
 * copied from legacy's LEVERS and PRESETS; `harness.test.ts` checks they still agree.
 */
export const RANGES: Record<Exclude<keyof Decisions, "doors">, [number, number]> = {
  price: [-10, 10],
  brand: [5, 55],
  fresh: [20, 55],
  buffer: [-10, 30],
  hours: [2800, 4800],
  wage: [17, 30],
  self: [0, 95],
  online: [0, 20],
};

export const PRESETS: [string, Partial<Decisions>][] = [
  ["handed", {}],
  ["raise-10", { price: 10 }],
  ["price-cutter", { price: -6, brand: 40, fresh: 25, hours: 3550, self: 60 }],
  ["skeleton", { hours: 3200, wage: 19, self: 70 }],
  ["fresh-market", { price: 3, fresh: 45, hours: 4600, wage: 25, buffer: 8 }],
  ["online-push", { online: 15, hours: 4350 }],
];

/** A stretch of quarters run under one plan; changes apply on top of the previous segment. */
export interface Segment {
  d?: Partial<Decisions>;
  w?: Partial<World>;
  quarters: number;
}

export interface ModelPlan {
  id: string;
  d?: Partial<Decisions>;
  w?: Partial<World>;
  /** Extra starting loyalties for `week`, `next` and `project` besides 1. */
  loyal?: number[];
  /** A chained run, as the page's "Run the quarter" chains loyalty. */
  run?: Segment[];
}

export const modelPlans: ModelPlan[] = [
  { id: "start", loyal: [0.6, 0.85, 1.15] },
  ...PRESETS.slice(1).map(([id, d]) => ({ id: `preset-${id}`, d })),
  ...Object.entries(RANGES).flatMap(([k, [lo, hi]]) => [
    { id: `${k}-min`, d: { [k]: lo } },
    { id: `${k}-max`, d: { [k]: hi } },
  ]),
  { id: "doors", d: { doors: 1 } },
  { id: "rival", w: { rival: 1 }, loyal: [0.745] },
  { id: "inflation", w: { inflation: 1 } },
  { id: "both-shocks", w: { rival: 1, inflation: 1 } },
  { id: "loser", d: { price: -10, hours: 4800, wage: 30, online: 20 }, w: { inflation: 1 } },
  // Combined levers reach the cap() bounds no single lever does (PR #3 review): wait hits 30 and
  // the shelf gap hits .6.
  { id: "caps-short", d: { hours: 2800, wage: 17, fresh: 55, online: 20, self: 0 } },
  {
    id: "caps-short-rival",
    d: { hours: 2800, wage: 17, fresh: 55, online: 20, self: 0 },
    w: { rival: 1 },
  },
  // Off-range values a saved state can carry, since good() accepts any finite number: they push
  // turnover to both ends of its cap. The staff-ability cap [.4, 1.2] can't bind: with turnover
  // held to [.04, 1.6], 1 - .5 * (turnover - .44) only spans [.42, 1.2], so removing that cap
  // changes no reachable output (checked by mutation, PR #3 review).
  { id: "off-wage-low", d: { wage: 10 } },
  { id: "off-wage-high", d: { wage: 60 } },
  { id: "off-hours-high", d: { hours: 8000 } },
  { id: "off-hours-low", d: { hours: 1000, wage: 12 } },
  // The nearest single-lever plan to the page's $50 bar threshold: one reason at about -$39.
  // No single slider step lands between $40 and $60, so this guards a threshold of 39 or less.
  { id: "near-threshold", d: { fresh: 34 } },
  {
    id: "run-40",
    run: [
      { d: { price: 10 }, quarters: 6 },
      { d: { price: 0, hours: 3300 }, quarters: 5 },
      { w: { rival: 1 }, quarters: 5 },
      { d: { price: -4, brand: 35, self: 50 }, quarters: 8 },
      { d: { doors: 1 }, w: { inflation: 1 }, quarters: 8 },
      { d: { fresh: 50, buffer: 20, online: 12, wage: 26 }, w: { rival: 0 }, quarters: 8 },
    ],
  },
];
