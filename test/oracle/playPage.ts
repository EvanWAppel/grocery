import { Page, type PageRecord } from "./page";
import type { PageScenario } from "./pageScenarios";

export interface PageTrace {
  id: string;
  records: PageRecord[];
}

const label = (i: number, step: object) => `${i + 1}:${Object.keys(step)[0]}`;

/** Boot a page from `html` and play a scenario, recording after boot and after each step. */
export function playPage(html: string, sc: PageScenario): PageTrace {
  let page = new Page({ html, chartWidth: sc.chartWidth, storage: sc.storage });
  const records: PageRecord[] = [];
  const take = (l: string) => {
    if (page.errors.length)
      throw new Error(`page error in ${sc.id} at ${l}:\n${page.errors.join("\n")}`);
    records.push(page.record(l));
  };
  try {
    take("boot");
    for (const [i, step] of sc.steps.entries()) {
      if ("reload" in step) {
        const storage = page.storage();
        page.close();
        page = new Page({ html, chartWidth: sc.chartWidth, storage });
      } else page.act(step);
      take(label(i, step));
    }
    return { id: sc.id, records };
  } finally {
    page.close();
  }
}
