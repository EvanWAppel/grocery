import { RANGES } from "./modelPlans";
import type { Action } from "./page";
import { STORAGE_KEY } from "./page";

export interface PageScenario {
  id: string;
  chartWidth?: number;
  storage?: Record<string, string>;
  steps: Action[];
}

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
      { slide: "price", values: [9, 8, 6, 4] },
      { slide: "hours", values: [3900, 3850, 3600] },
      { click: "undo" },
      { click: "undo" },
      { click: "undo" },
    ],
  },
  ...KEYS.map((k) => ({
    id: `lever-${k}`,
    steps: [
      { slide: k, values: [RANGES[k][0]] },
      { slide: k, values: [RANGES[k][1]] },
      { click: "reset" },
    ] satisfies Action[],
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
      { slide: "price", values: [-10] },
      { slide: "hours", values: [4800] },
      { slide: "wage", values: [30] },
      { check: "inflation", on: true },
      { click: "reset" },
      { slide: "self", values: [0] },
      { slide: "self", values: [92] },
      { slide: "self", values: [95] },
      { slide: "online", values: [20] },
      { slide: "hours", values: [2800] },
      { slide: "fresh", values: [55] },
      { slide: "buffer", values: [30] },
      { slide: "buffer", values: [-10] },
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
    ],
  },
  {
    id: "reload",
    steps: [
      ...run(3),
      { slide: "brand", values: [30] },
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
