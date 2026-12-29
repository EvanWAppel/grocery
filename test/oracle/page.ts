import { JSDOM, VirtualConsole } from "jsdom";

/**
 * One jsdom harness for both pages (the boot contract, PRD "Page oracle"). The page runs as
 * classic scripts in jsdom's own realm, and every stub goes in before any script runs.
 */
export interface PageOptions {
  html: string;
  /** What `#chart.clientWidth` reports; legacy falls back to 600 when it is 0. */
  chartWidth?: number | undefined;
  /** Seeded `localStorage`, key → raw string. */
  storage?: Record<string, string> | undefined;
}

export type Action =
  /** One `input` event, as a drag fires many; legacy counts a drag as one undo. */
  | { input: string; value: number }
  /** The `change` event that ends a drag. */
  | { change: string }
  | { check: string; on: boolean }
  | { preset: number }
  | { click: "run" | "undo" | "reset" }
  /** Pointer on the chart at a clientX; `leave` ignores x. */
  | { pointer: "move" | "down" | "leave"; x?: number }
  /** Change `#chart.clientWidth` and fire the ResizeObserver. */
  | { resize: number }
  /** Boot a fresh page with this page's `localStorage`. */
  | { reload: true };

export const STORAGE_KEY = "grocery-sim-1";
/** Where the chart's left edge sits in the viewport. */
const CHART_LEFT = 37;

/**
 * Fixed inline styles that the port replaces under the strict CSP (D-006, D-012). The
 * snapshot rewrites legacy's form into the port's, so both compare equal; the CSS parity test
 * in G4 checks that each class carries the same declarations. Matched against the whole raw
 * attribute, so a computed style is never dropped by accident.
 */
export const STATIC_STYLES: Record<string, { cls: string } | { attr: [string, string] }> = {
  "margin-top:18px": { cls: "gap-top" },
  "border-top:3px solid var(--ink)": { cls: "row-total" },
  "fill:#1b1c12": { attr: ["fill", "#1b1c12"] },
};

/** `prop:value` pairs split from a raw style string, in source order. */
export function splitStyle(raw: string): [string, string][] {
  return raw
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((decl) => {
      const i = decl.indexOf(":");
      if (i < 1) throw new Error(`unparseable style declaration "${decl}" in "${raw}"`);
      return [decl.slice(0, i).trim().toLowerCase(), decl.slice(i + 1).trim()];
    });
}

export interface PageRecord {
  label: string;
  /** Normalized markup of `<header>`, `<main>` and `#bar`. */
  markup: string;
  /** Every input's live properties, which markup never shows (legacy lines 432–433). */
  inputs: Record<string, { value: string; checked: boolean }>;
  storage: string | null;
  /** `<body>`'s element children other than scripts, `<html>`'s attributes and the title. */
  frame: string;
  /** Uncaught errors since the last record, first line only. */
  errors: string[];
}

export class Page {
  readonly dom: JSDOM;
  private chartWidth: number;
  private resizers: ResizeObserverCallback[] = [];
  /** Uncaught script errors; jsdom would otherwise only print them. */
  readonly errors: string[] = [];
  /** console.* output from the page, for debugging a failing scenario. */
  readonly logs: string[] = [];

  constructor(o: PageOptions) {
    this.chartWidth = o.chartWidth ?? 640;
    const virtualConsole = new VirtualConsole();
    virtualConsole.on("jsdomError", (e) => this.errors.push(e.stack ?? e.message));
    for (const level of ["log", "debug", "warn", "error"] as const)
      virtualConsole.on(level, (...a: unknown[]) => this.logs.push(`${level}: ${a.join(" ")}`));
    this.dom = new JSDOM(o.html, {
      virtualConsole,
      url: "http://localhost/",
      runScripts: "dangerously",
      beforeParse: (w) => this.stub(w as unknown as Window & typeof globalThis, o),
    });
  }

  get window(): Window & typeof globalThis {
    return this.dom.window as unknown as Window & typeof globalThis;
  }

  private stub(w: Window & typeof globalThis, o: PageOptions): void {
    const page = this;
    for (const [k, v] of Object.entries(o.storage ?? {})) w.localStorage.setItem(k, v);
    Object.defineProperty(w.Element.prototype, "clientWidth", {
      get(this: Element) {
        return this.id === "chart" ? page.chartWidth : 0;
      },
    });
    // The chart's left edge sits at clientX CHART_LEFT, so a port that forgets to subtract it
    // lands on the wrong quarter (PR #3 review).
    w.Element.prototype.getBoundingClientRect = function (this: Element) {
      const width = this.id === "chart" ? page.chartWidth : 0;
      const left = this.id === "chart" ? CHART_LEFT : 0;
      return {
        left,
        top: 0,
        right: left + width,
        bottom: 320,
        width,
        height: 320,
        x: left,
        y: 0,
      } as DOMRect;
    };
    // The tooltip's width decides which side of the cursor it sits on: 7 px per character.
    Object.defineProperty(w.HTMLElement.prototype, "offsetWidth", {
      get(this: HTMLElement) {
        return this.id === "tip" ? (this.textContent ?? "").length * 7 : 0;
      },
    });
    w.ResizeObserver = class {
      constructor(private cb: ResizeObserverCallback) {}
      observe() {
        page.resizers.push(this.cb);
      }
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  }

  private el<T extends HTMLElement>(id: string): T {
    const e = this.window.document.getElementById(id);
    if (!e) throw new Error(`no #${id} on the page`);
    return e as T;
  }

  act(a: Exclude<Action, { reload: true }>): void {
    const w = this.window;
    const fire = (el: EventTarget, type: string) =>
      el.dispatchEvent(new w.Event(type, { bubbles: true }));
    if ("input" in a) {
      // jsdom doesn't round a range input's value to its step as a browser does, so scenarios
      // only use on-step values.
      const e = this.el<HTMLInputElement>(a.input);
      e.value = String(a.value);
      fire(e, "input");
    } else if ("change" in a) {
      fire(this.el(a.change), "change");
    } else if ("check" in a) {
      const e = this.el<HTMLInputElement>(a.check);
      e.checked = a.on;
      fire(e, "change");
    } else if ("preset" in a) {
      const b = w.document.querySelector(`[data-p="${a.preset}"]`);
      if (!b) throw new Error(`no preset ${a.preset}`);
      (b as HTMLElement).click();
    } else if ("click" in a) {
      this.el(a.click).click();
    } else if ("pointer" in a) {
      const type = `pointer${a.pointer}`;
      // jsdom has no PointerEvent; a MouseEvent carries clientX the same way.
      const clientX = CHART_LEFT + (a.x ?? 0);
      this.el("chart").dispatchEvent(new w.MouseEvent(type, { clientX, bubbles: true }));
    } else if ("resize" in a) {
      this.chartWidth = a.resize;
      for (const cb of this.resizers) cb([], {} as ResizeObserver);
    }
  }

  storage(): Record<string, string> {
    const v = this.window.localStorage.getItem(STORAGE_KEY);
    return v === null ? {} : { [STORAGE_KEY]: v };
  }

  record(label: string): PageRecord {
    const d = this.window.document;
    const parts = ["header", "main", "#bar"].map((sel) => {
      const e = d.querySelector(sel);
      if (!e) throw new Error(`no ${sel} on the page`);
      return this.normalize(e.cloneNode(true) as Element);
    });
    const inputs: PageRecord["inputs"] = {};
    for (const e of d.querySelectorAll("input"))
      inputs[e.id] = { value: e.value, checked: e.checked };
    const body = [...d.body.children]
      .filter((e) => e.tagName !== "SCRIPT")
      .map((e) => `${e.tagName.toLowerCase()}#${e.id}`);
    const html = [...d.documentElement.attributes].map((a) => `${a.name}=${a.value}`);
    return {
      label,
      markup: parts.join("\n"),
      inputs,
      storage: this.window.localStorage.getItem(STORAGE_KEY),
      frame: [d.title, html.join(" "), body.join(" ")].join(" | "),
      errors: this.errors.splice(0).map((e) => e.split("\n")[0] ?? ""),
    };
  }

  /**
   * Make legacy's inline styles and the port's CSSOM writes comparable (D-012). Each raw style
   * is split into declarations, every one is put through jsdom's CSS parser on a scratch
   * element, and the parsed values are written back sorted. A declaration the parser drops
   * fails loudly instead of matching an equally empty other side. Class lists are sorted.
   */
  private normalize(root: Element): string {
    const scratch = this.window.document.createElement("div");
    for (const e of [root, ...root.querySelectorAll("*")]) {
      const raw = e.getAttribute("style");
      if (raw !== null) {
        const fixed = STATIC_STYLES[raw.trim()];
        if (fixed) {
          e.removeAttribute("style");
          if ("cls" in fixed) e.classList.add(fixed.cls);
          else e.setAttribute(...fixed.attr);
        } else {
          const decls = splitStyle(raw).map(([prop, value]) => {
            scratch.removeAttribute("style");
            scratch.style.setProperty(prop, value);
            const parsed = scratch.style.getPropertyValue(prop);
            if (!parsed) throw new Error(`jsdom dropped "${prop}: ${value}" from style "${raw}"`);
            return `${prop}: ${parsed}`;
          });
          e.setAttribute("style", decls.sort().join("; "));
        }
      }
      const cls = e.getAttribute("class");
      if (cls !== null) e.setAttribute("class", cls.split(/\s+/).filter(Boolean).sort().join(" "));
    }
    return root.outerHTML;
  }

  close(): void {
    this.window.close();
  }
}
