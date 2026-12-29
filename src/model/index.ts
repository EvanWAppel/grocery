export const START = {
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
export const WORLD = { rival: 0, inflation: 0 };

export type Decisions = typeof START;
export type World = typeof WORLD;

const S0 = 668000,
  OOS0 = 0.066,
  SHELF0 = 0.0893,
  T0 = 15600,
  LOAD = 1.2,
  TURN0 = 0.44;
const STAFF0 = 131,
  HIRE = 2500,
  ENERGY = (45000 * 5.69) / 52,
  RENT = 0.029 * S0;

export const pdf = (z: number) => Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI);
export const cdf = (z: number) => {
  // Approximate the standard normal CDF with Abramowitz and Stegun 26.2.17.
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const p =
    pdf(z) *
    t *
    (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - p : p;
};

// The fresh order buffer determines both expected leftovers and unmet demand.
const SIG = 0.15; // daily swing in fresh demand
const left = (b: number) => SIG * ((b / SIG) * cdf(b / SIG) + pdf(b / SIG));
const short = (b: number) => SIG * (pdf(b / SIG) - (b / SIG) * (1 - cdf(b / SIG)));

const u0 = START.brand / 100,
  f0 = START.fresh / 100,
  s0 = START.self / 100,
  o0 = START.online / 100;
const norm = 1 - 0.2 * u0; // store brand sells for 20% less
const ctrPrice = (u: number) => (1 - 0.2 * u) / norm;
const ctrCost = (u: number) => ((1 - u) * 0.74 + u * 0.52) / norm; // margins of 26% and 35%
const freshCost = (0.682 - (1 - f0) * ctrCost(u0)) / f0; // sets starting gross margin at 27.9%
const spoilK = 0.025 / (f0 * left(START.buffer / 100));
const cap = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const fixedHours =
  START.hours - 629 - 1809 - (T0 * ((1 - s0) * 3.3 + s0 * 1.1)) / 60 - ((o0 * S0) / 112) * 0.6;

/** A quarter's results, expressed as weekly figures. Loyalty starts at 1. */
function week(d: Decisions, w: World, loyal: number) {
  const p = d.price / 100,
    u = d.brand / 100,
    f = d.fresh / 100,
    b = d.buffer / 100,
    s = d.self / 100,
    o = d.online / 100;
  const mkt = w.inflation ? 0.03 : 0,
    infl = w.inflation ? 0.05 : 0;
  const turnover = cap(TURN0 * (START.wage / d.wage) ** 3, 0.04, 1.6);
  const able = d.hours * cap(1 - 0.5 * (turnover - TURN0), 0.4, 1.2);
  const freshShort = short(b);
  const cust = loyal * Math.exp(-0.3 * p);
  let vol = cust,
    need = START.hours,
    r = 1,
    oos = OOS0;
  // Staffing determines shelf gaps, which affect sales and the hours needed to restock.
  // Keep all 60 passes and the order of operations to match the legacy calculation exactly.
  for (let i = 0; i < 60; i++) {
    const sales = S0 * vol * ((1 - f) * ctrPrice(u) + f) * (1 + p) * (1 + mkt);
    need =
      fixedHours +
      (629 * vol * (1 - f)) / (1 - f0) +
      (1809 * vol * f) / f0 +
      (T0 * cust * ((1 - s) * 3.3 + s * 1.1)) / 60 +
      ((o * sales) / 112) * 0.6;
    r = able / need;
    oos = cap(SHELF0 * r ** -2.5, 0.02, 0.6) * (1 - f) + freshShort * f;
    const nv = cust * (1 - 0.48 * (oos - OOS0)) * (1 + 0.3 * (o - o0));
    vol = (vol + nv) / 2;
  }
  const sales = S0 * vol * ((1 - f) * ctrPrice(u) + f) * (1 + p) * (1 + mkt);
  const goods = S0 * vol * ((1 - f) * ctrCost(u) + f * freshCost) * (1 + infl);
  const spoil = S0 * vol * f * left(b) * spoilK * (1 + infl);
  const theft =
    ((sales * 0.014 * (1 + 0.407 * s)) / (1 + 0.407 * s0)) * (1 + 0.3 * (turnover - TURN0));
  const labor =
    d.hours * d.wage * LOAD + (((turnover * d.hours) / START.hours - TURN0) * STAFF0 * HIRE) / 52;
  const energy = ENERGY * (d.doors ? 0.8 : 1);
  const cards = sales * 0.0124;
  const orders = (o * sales) / 112;
  const delivery = orders * (112 * 0.08 - 5);
  const rent = RENT + (d.doors ? 240000 / 520 : 0);
  const other = 0.0462 * S0;
  const profit = sales - goods - spoil - theft - labor - energy - cards - delivery - rent - other;
  const wait = cap(4 * r ** -3, 0.5, 30);
  return {
    sales,
    goods,
    spoil,
    theft,
    shrink: spoil + theft,
    labor,
    energy,
    cards,
    delivery,
    rent,
    other,
    profit,
    margin: profit / sales,
    gross: 1 - (goods + spoil + theft) / sales,
    need,
    able,
    r,
    oos,
    freshShort,
    wait,
    turnover,
    orders,
    cust,
    spoilRate: spoil / (S0 * vol * f),
    loyal,
  };
}

export type Week = ReturnType<typeof week>;

// Where loyalty settles if this experience never changes.
function pull(d: Decisions, w: World, o: Week) {
  const p = d.price / 100,
    u = d.brand / 100 - u0,
    f = d.fresh / 100 - f0,
    s = d.self / 100;
  return (
    Math.exp(
      -2.9 * p -
        25 * Math.max(0, p) ** 2 -
        3.5 * (o.oos - OOS0) -
        0.035 * (o.wait - 4) +
        0.1 * u -
        0.9 * u * u +
        0.5 * f -
        1.2 * f * f -
        0.2 * Math.max(0, s - 0.5) ** 2,
    ) * (w.rival ? 0.745 : 1)
  );
}

const STEP = 0.35;
function next(d: Decisions, w: World, loyal: number) {
  // Each pass updates the store experience while holding the initial loyalty fixed.
  let estimate = loyal;
  for (let i = 0; i < 25; i++) {
    const o = week(d, w, estimate);
    estimate = (estimate + loyal + STEP * (pull(d, w, o) - loyal)) / 2;
  }
  return week(d, w, estimate);
}

function project(d: Decisions, w: World, loyal: number, n: number) {
  const quarters: Week[] = [];
  for (let i = 0; i < n; i++) {
    const o = next(d, w, loyal);
    quarters.push(o);
    loyal = o.loyal;
  }
  return quarters;
}

// The 24-quarter projection always contains a final week.
const settled = (d: Decisions, w: World) => project(d, w, 1, 24)[23] as Week;

/**
 * Apply the changes in both directions and average each contribution. For example,
 * the savings from self-checkout can depend on whether staffing has already changed.
 */
function reasons(d: Decisions, w: World) {
  const steps = [
    ...(Object.keys(START) as (keyof Decisions)[]).map((k) => ["d", k] as const),
    ...(Object.keys(WORLD) as (keyof World)[]).map((k) => ["w", k] as const),
  ];
  const sum: Record<string, number> = {};
  for (const order of [steps, [...steps].reverse()]) {
    const cd = { ...START },
      cw = { ...WORLD };
    let prev = settled(cd, cw).profit;
    for (const [type, k] of order) {
      let now = prev;
      if (type === "d") {
        if (d[k] !== cd[k]) {
          cd[k] = d[k];
          now = settled(cd, cw).profit;
        }
      } else if (w[k] !== cw[k]) {
        cw[k] = w[k];
        now = settled(cd, cw).profit;
      }
      sum[k] = (sum[k] || 0) + (now - prev) / 2;
      prev = now;
    }
  }
  return sum;
}

// Golden runs opt into legacy behavior. Both modes share the same equations until
// a confirmed model fix needs a separate path (D-005).
export function createModel({ legacyCompat = false } = {}) {
  return { legacyCompat, week, next, project, settled, reasons };
}

export const M = createModel();
