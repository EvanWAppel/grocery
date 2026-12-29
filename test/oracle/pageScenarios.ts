import { RANGES } from "./modelPlans";
import type { Action } from "./page";
import { STORAGE_KEY } from "./page";

export interface PageScenario {
  id: string;
  chartWidth?: number;
  storage?: Record<string, string>;
  /** Legacy throws in this scenario; the errors are recorded instead of failing the run. */
  allowErrors?: boolean;
  steps: Action[];
}

/** A drag: one record per `input` value, then one for the closing `change` (PR #3 review). */
const slide = (id: string, ...values: number[]): Action[] => [
  ...values.map((value) => ({ input: id, value })),
  { change: id },
];
const saved = (state: object) => ({ [STORAGE_KEY]: JSON.stringify(state) });
const D0 = {
  price: 0,
  brand: 21,
  fresh: 35,
  buffer: 10,
  hours: 3950,
  wage: 23,
  self: 33,
  online: 1,
  doors: 0,
};
const W0 = { rival: 0, inflation: 0 };

const run = (n: number): Action[] => Array.from({ length: n }, () => ({ click: "run" }) as const);
const KEYS = Object.keys(RANGES) as (keyof typeof RANGES)[];

/** Page scenarios (TASKS T-O04). `harness.test.ts` checks the edge cases they must reach. */
export const pageScenarios: PageScenario[] = [
  { id: "boot", steps: [] },
  { id: "boot-narrow", chartWidth: 343, steps: [] },
  { id: "boot-no-width", chartWidth: 0, steps: [] },
  { id: "presets", steps: [0, 1, 2, 3, 4, 5, 0].map((preset) => ({ preset })) },
  {
    id: "drag-and-undo",
    steps: [
      ...slide("price", 9, 8, 6, 4),
      ...slide("hours", 3900, 3850, 3600),
      { click: "undo" },
      { click: "undo" },
      { click: "undo" },
    ],
  },
  ...KEYS.map((k) => ({
    id: `lever-${k}`,
    steps: [...slide(k, RANGES[k][0]), ...slide(k, RANGES[k][1]), { click: "reset" }] as Action[],
  })),
  {
    id: "checks",
    steps: [
      { check: "doors", on: true },
      { check: "rival", on: true },
      { check: "inflation", on: true },
      { check: "rival", on: false },
      { click: "undo" },
      { check: "doors", on: false },
    ],
  },
  {
    id: "edges",
    steps: [
      { click: "reset" },
      ...slide("price", -10),
      ...slide("hours", 4800),
      ...slide("wage", 30),
      { check: "inflation", on: true },
      { click: "reset" },
      ...slide("self", 0),
      ...slide("self", 92),
      ...slide("self", 95),
      ...slide("online", 20),
      ...slide("hours", 2800),
      ...slide("fresh", 55),
      ...slide("buffer", 30),
      ...slide("buffer", -10),
      // Combined, the levers reach the wait and shelf-gap caps (model plan caps-short).
      { click: "reset" },
      ...slide("hours", 2800),
      ...slide("wage", 17),
      ...slide("fresh", 55),
      ...slide("online", 20),
      ...slide("self", 0),
    ],
  },
  {
    // More than 60 marks, so the undo stack drops its oldest entries (legacy line 354).
    id: "deep-undo",
    steps: [
      ...Array.from({ length: 62 }, (_, i) => ({ check: "doors", on: i % 2 === 0 }) as const),
      ...Array.from({ length: 61 }, () => ({ click: "undo" }) as const),
    ],
  },
  { id: "run-to-40", steps: [...run(41), { click: "undo" }, { click: "run" }] },
  {
    id: "run-mixed",
    steps: [
      ...run(3),
      { preset: 3 },
      ...run(4),
      { check: "rival", on: true },
      ...run(2),
      { click: "undo" },
      { click: "reset" },
      ...run(2),
    ],
  },
  {
    id: "chart-pointer",
    steps: [
      ...run(4),
      { pointer: "move", x: 60 },
      { pointer: "move", x: 300 },
      { pointer: "move", x: 630 },
      { pointer: "down", x: 120 },
      { pointer: "move", x: -40 },
      { pointer: "move", x: 900 },
      { pointer: "leave" },
      { resize: 343 },
      { pointer: "move", x: 200 },
      { resize: 900 },
      { pointer: "leave" },
      // Hover the last forecast quarter, then shrink the chart under it and grow it back: the
      // hover must clear rather than return (legacy line 443).
      { resize: 640 },
      { pointer: "move", x: 620 },
      { click: "reset" },
      { click: "undo" },
      { pointer: "move", x: 400 },
      ...slide("price", 4, 2),
      { pointer: "leave" },
    ],
  },
  {
    id: "reload",
    steps: [
      ...run(3),
      ...slide("brand", 30),
      { check: "doors", on: true },
      { reload: true },
      { click: "undo" },
      { reload: true },
      ...run(1),
    ],
  },
  { id: "storage-corrupt", storage: { [STORAGE_KEY]: '{"d":' }, steps: [] },
  { id: "storage-partial", storage: { [STORAGE_KEY]: '{"d":{"price":3},"w":{}}' }, steps: [] },
  {
    id: "storage-nonfinite",
    storage: {
      [STORAGE_KEY]: JSON.stringify({
        d: {
          price: 0,
          brand: 21,
          fresh: 35,
          buffer: 10,
          hours: 3950,
          wage: 23,
          self: 33,
          online: 1,
          doors: 0,
        },
        w: { rival: 0, inflation: 0 },
        hist: [{ profit: null, loyal: 1 }],
        undo: [],
        example: false,
      }),
    },
    steps: [],
  },
  {
    // good() accepts an empty world, off-range and off-step decisions, and thin history.
    id: "storage-odd",
    storage: saved({
      d: { ...D0, wage: 60, hours: 8000, price: 3.7 },
      w: {},
      hist: [{ profit: 1000, loyal: 1 }],
      undo: [],
      example: false,
    }),
    steps: [{ click: "run" }, { check: "rival", on: true }, { click: "undo" }],
  },
  {
    // Junk in the saved undo stack: legacy throws inside the Undo click handler.
    id: "storage-junk-undo",
    allowErrors: true,
    storage: saved({ d: D0, w: W0, hist: [], undo: ["not json", "{}"], example: false }),
    steps: [{ click: "undo" }, { click: "undo" }, { click: "run" }],
  },
  {
    id: "storage-valid",
    storage: {
      [STORAGE_KEY]: JSON.stringify({
        d: {
          price: 2,
          brand: 30,
          fresh: 40,
          buffer: 5,
          hours: 4100,
          wage: 24,
          self: 50,
          online: 6,
          doors: 1,
        },
        w: { rival: 1, inflation: 0 },
        hist: [{ profit: 9000, sales: 650000, margin: 0.014, oos: 0.07, cust: 0.95, loyal: 0.9 }],
        undo: [],
        example: false,
      }),
    },
    steps: [{ click: "run" }, { click: "undo" }],
  },
];
