import Link from "next/link";
import type { Activity } from "@ervwork/core";
import { describeChange } from "@/features/issues/describe-change";
import { Person, StageMark, stageColor, tint, TypeMark } from "@/features/issues/marks";
import { RichText } from "@/features/rich-text/view";

const UNITS = [["day", 86_400], ["hour", 3600], ["minute", 60]] as const;
const relative = new Intl.RelativeTimeFormat("en", { numeric: "always" });
export function ago(iso: string, now: number): string {
  const seconds = Math.max(0, (now - Date.parse(iso)) / 1000);
  const unit = UNITS.find(([, size]) => seconds >= size);
  return unit ? relative.format(-Math.floor(seconds / unit[1]), unit[0]) : "Just now";
}

/** What happened, newest first, under the day it happened on. */
export function ActivityFeed({ activity, workspace, timeZone, now }: { activity: Activity[]; workspace: string; timeZone: string; now: number }) {
  if (activity.length === 0) return <p className="text-muted-foreground">Nothing has changed yet.</p>;
  const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...options, timeZone });
  const dayName = format({ weekday: "long", day: "numeric", month: "long" }), exact = format({ dateStyle: "medium", timeStyle: "short" });
  const nameOf = (at: number) => { const name = dayName.format(at); return name === dayName.format(now) ? "Today" : name === dayName.format(now - 86_400_000) ? "Yesterday" : name; };
  const days: { name: string; entries: Activity[] }[] = [];
  for (const entry of activity) {
    const name = nameOf(Date.parse(entry.at));
    if (days.at(-1)?.name === name) days.at(-1)!.entries.push(entry);
    else days.push({ name, entries: [entry] });
  }
  return days.map(({ name, entries }) => (
    <section key={name} aria-label={name} className="mb-5 last:mb-0">
      <h3 className="mb-2.5 text-[13px] font-semibold">{name}</h3>
      <ol className="space-y-4">
        {entries.map(({ id, name: who, at, issue, change, comment }) => (
          <li key={id} className="flex gap-3">
            <span aria-hidden="true"><Person name={who} /></span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                <strong className="font-semibold">{who}</strong><span className="min-w-0 break-words">{change ? describeChange(change) : "commented"} on</span>
                <span className="inline-flex max-w-full items-center gap-1.5 rounded-md border bg-background px-1.5 py-0.5">
                  <TypeMark type={issue.type} /><Link href={`/${workspace}/issues/${issue.ref}`} className="truncate text-link hover:underline">{issue.ref}: {issue.title}</Link>
                  <span className="flex shrink-0 items-center gap-1 rounded-[5px] px-1.5 text-xs leading-5 font-medium" style={{ background: tint(stageColor(issue.status), 18) }}><StageMark {...issue.status} />{issue.status.name}</span>
                </span>
              </div>
              <time dateTime={at} title={exact.format(new Date(at))} className="text-[13px] text-muted-foreground">{ago(at, now)}</time>
              {comment && <div className="mt-2 max-h-60 max-w-2xl overflow-hidden rounded-md border px-3 py-2"><RichText doc={comment.doc} text={comment.text} workspace={workspace} files={comment.files} /></div>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  ));
}
