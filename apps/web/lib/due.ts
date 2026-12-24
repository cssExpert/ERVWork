/** Today in a time zone, as YYYY-MM-DD. */
export const calendarDay = (timeZone?: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());

/** Due dates are calendar days. "Today" is the reader's own. */
export function describeDue(dueDate: string, timeZone?: string): { text: string; tone: "late" | "soon" | "later" } {
  const days = Math.round((Date.parse(dueDate) - Date.parse(calendarDay(timeZone))) / 86_400_000);
  if (days < 0) return { text: days === -1 ? "1 day late" : `${-days} days late`, tone: "late" };
  if (days === 0) return { text: "Today", tone: "soon" };
  if (days === 1) return { text: "Tomorrow", tone: "soon" };
  return { text: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(dueDate)), tone: "later" };
}
export const DUE_TONE = { late: "text-destructive font-medium", soon: "text-caution font-medium", later: "text-muted-foreground" };
