import { Row } from "@/components/page";
import { formatDate, formatTime } from "@/lib/format";
import { describeActivity } from "./activity";

interface Entry { id: string; actorName: string; action: string; targetName: string; details: unknown; createdAt: Date }

/** A diary: the date is written in the margin once, on the first entry of each day. */
export function ActivityLog({ entries, timeZone }: { entries: Entry[]; timeZone: string }) {
  return entries.map((entry, i) => {
    const day = formatDate(entry.createdAt, timeZone);
    const first = i === 0 || day !== formatDate(entries[i - 1]!.createdAt, timeZone);
    return (
      <Row key={entry.id} margin={<span className={first ? "font-medium text-foreground" : "sr-only"}>{day}</span>} className="flex gap-4">
        <time dateTime={entry.createdAt.toISOString()} className="shrink-0 text-muted-foreground">{formatTime(entry.createdAt, timeZone)}</time>
        <p className="min-w-0 break-words"><span className="font-medium">{entry.actorName}</span> {describeActivity(entry)}</p>
      </Row>
    );
  });
}
