/**
 * Two encodings of a record. `exact` keeps every bit (JSON numbers round-trip exactly; -0, NaN
 * and ±Infinity are tagged) and is what lockstep runs compare. `quantize` rounds every number,
 * including decimals inside strings such as SVG coordinates, to 9 significant digits for the
 * committed goldens, because V8's `**` and `Math.exp` drift by an ulp across platforms (D-003).
 */
const tag = (v: number): number | string => {
  if (Object.is(v, -0)) return "#-0";
  return Number.isFinite(v) ? v : `#${v}`;
};

export function exact(value: unknown): string {
  return JSON.stringify(value, (_k, v) => (typeof v === "number" ? tag(v) : v), 1);
}

const NUM = /-?(?:\d+\.\d*|\.\d+|\d+)(?:e[-+]?\d+)?/gi;
export const round9 = (v: number): number => Number(v.toPrecision(9));

export function quantizeText(s: string): string {
  return s.replace(NUM, (m) => {
    const v = Number(m);
    // Only numbers with a decimal point: computed floats print one, and integers such as the
    // SEC link's accession number must stay exact (PR #3 review).
    if (
      !m.includes(".") ||
      !Number.isFinite(v) ||
      m.replace(/^-|\.|e.*$/gi, "").replace(/^0+/, "").length <= 9
    )
      return m;
    return String(round9(v));
  });
}

export function quantize(value: unknown): string {
  return JSON.stringify(
    value,
    (_k, v) => {
      if (typeof v === "number") {
        const t = tag(v);
        return typeof t === "number" ? round9(t) : t;
      }
      return typeof v === "string" ? quantizeText(v) : v;
    },
    1,
  );
}
