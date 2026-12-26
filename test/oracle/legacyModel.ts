import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { legacyPath } from "../helpers/paths";

/** The legacy page's `<script id="model">`, verbatim. */
export function legacyModelSource(): string {
  const html = readFileSync(legacyPath, "utf8");
  const m = html.match(/<script id="model">([\s\S]*?)<\/script>/);
  if (!m?.[1]) throw new Error('legacy/index.html has no <script id="model"> block');
  return m[1];
}

export type Decisions = Record<
  "price" | "brand" | "fresh" | "buffer" | "hours" | "wage" | "self" | "online" | "doors",
  number
>;
export type World = Record<"rival" | "inflation", number>;
/** One quarter's output; every field is a number. */
export type Week = Record<string, number>;

export interface ModelApi {
  week(d: Decisions, w: World, loyal: number): Week;
  next(d: Decisions, w: World, loyal: number): Week;
  project(d: Decisions, w: World, loyal: number, n: number): Week[];
  settled(d: Decisions, w: World): Week;
  reasons(d: Decisions, w: World): Record<string, number>;
}

export interface ModelModule {
  START: Decisions;
  WORLD: World;
  M: ModelApi;
}

/**
 * Evaluate the model script in its own vm context. Top-level const is a lexical binding, not a
 * context property, so the appended expression hands the names back as the completion value.
 */
export function loadLegacyModel(): ModelModule {
  const code = `${legacyModelSource()}\n;({ START, WORLD, M })`;
  return runInContext(code, createContext({}), { filename: "legacy-model.js" }) as ModelModule;
}
