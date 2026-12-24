const FIELDS: Record<string, string> = { title: "title", priority: "priority", points: "story points", startDate: "start date", dueDate: "due date", labels: "labels", assignee: "assignee", reporter: "reporter", type: "type", parent: "parent", status: "status" };

export function describeChange(entry: { field: string; before: string | null; after: string | null }): string {
  if (entry.field === "created") return "created this issue";
  if (entry.field === "description") return "edited the description";
  if (entry.field === "attachment") return entry.after ? `attached ${entry.after}` : `deleted the file ${entry.before}`;
  if (entry.field === "link") return entry.after ? `added a link: ${entry.after}` : `removed a link: ${entry.before}`;
  const field = FIELDS[entry.field] ?? entry.field;
  if (!entry.before) return `set the ${field} to ${entry.after}`;
  if (!entry.after) return `cleared the ${field}, which was ${entry.before}`;
  return `changed the ${field} from ${entry.before} to ${entry.after}`;
}
