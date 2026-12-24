export const REPORTS = { overview: "Project and team overview", throughput: "Created and finished", duration: "Time to finish" };
export type Report = keyof typeof REPORTS;
export const SPANS = { "4": "Last 4 weeks", "12": "Last 12 weeks", "26": "Last 26 weeks" };

const pick = <T extends object>(choices: T, value: unknown, otherwise: keyof T & string) => (typeof value === "string" && Object.hasOwn(choices, value) ? (value as keyof T & string) : otherwise);
export const reportOf = (value: unknown): Report => pick(REPORTS, value, "overview");
export const spanOf = (value: unknown) => pick(SPANS, value, "12");

export function describeDays(days: number | null): string {
  if (days === null) return "No data";
  if (days < 1) return days * 24 < 1 ? "Under an hour" : `${Math.round(days * 24)} h`;
  return `${days < 10 ? Math.round(days * 10) / 10 : Math.round(days)} days`.replace(/^1 days$/, "1 day");
}

/** A round step that gives about four grid lines above zero. */
function gridStep(most: number): number {
  const rough = Math.max(1, most / 4), size = 10 ** Math.floor(Math.log10(rough));
  return ([1, 2, 5, 10].find((n) => n * size >= rough) ?? 10) * size;
}
/** Where the lines of a scale go, from zero to just past the largest value. */
export function gridLines(most: number): number[] {
  const step = gridStep(most);
  return Array.from({ length: Math.max(1, Math.ceil(most / step)) + 1 }, (_, i) => i * step);
}
