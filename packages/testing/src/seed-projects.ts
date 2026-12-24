import { systemDb } from "@ervwork/database";
import { PROJECT_TEMPLATES, type TemplateKey } from "@ervwork/validation";

/** type, title, column, priority, person, points, days until due, labels, epic (index in the same list) */
type Row = [string, string, number, number, number | null, number | null, number | null, string[], number?];

const CHECKOUT: Row[] = [
  ["epic", "Guest checkout", 1, 2, 3, null, 30, []],
  ["epic", "Faster payment confirmation", 1, 2, 3, null, 45, []],
  ["story", "Let customers pay without creating an account", 1, 1, 4, 8, 4, ["payments"], 0],
  ["task", "Validate postcode against the carrier's address service", 2, 2, 0, 3, 2, ["address"], 0],
  ["bug", "Discount code is lost when the basket is edited", 1, 1, 4, 2, -1, ["regression"]],
  ["story", "Show delivery slots before payment", 0, 2, 0, 5, 12, ["delivery"], 0],
  ["task", "Replace the legacy tax table with the rates service", 3, 3, 5, 5, 6, ["tax"]],
  ["bug", "Apple Pay sheet closes on slow connections", 2, 1, 4, 3, 1, ["payments", "mobile"], 1],
  ["improvement", "Remember the last delivery address", 0, 4, null, 2, null, ["address"]],
  ["story", "Send the receipt within ten seconds of payment", 0, 3, 5, 5, 18, ["email"], 1],
  ["task", "Load test the order endpoint at holiday volume", 3, 2, 6, 3, 3, ["performance"], 1],
  ["bug", "Currency symbol missing on the Swiss invoice", 4, 3, 5, 1, null, ["invoices"]],
  ["task", "Retire the old basket cookie", 4, 4, 4, 1, null, []],
  ["story", "Split payment across two cards", 0, 3, null, 8, null, ["payments"]],
  ["task", "Write the refund runbook for support", 1, 3, 0, 2, 8, ["docs"]],
  ["improvement", "Clearer message when a card is declined", 4, 2, 0, 2, null, ["payments"]],
];
const TRACKING: Row[] = [
  ["epic", "Live parcel map", 0, 2, 2, null, 60, []],
  ["story", "Show the driver's position on the tracking page", 1, 2, 5, 8, 10, ["maps"], 0],
  ["task", "Reduce location updates to one every 15 seconds", 0, 3, 4, 3, null, ["battery"], 0],
  ["bug", "Tracking page shows yesterday's estimate after midnight", 2, 1, 6, 2, 0, ["time zones"]],
  ["story", "Text the recipient when the driver is ten minutes away", 0, 2, 0, 5, 21, ["sms"], 0],
  ["task", "Archive tracking events older than two years", 3, 4, 5, 3, null, ["data"]],
];
const LAUNCH: Row[] = [
  ["task", "Customer story with the Rotterdam warehouse team", 1, 2, 7, null, 9, ["case study"]],
  ["task", "Price comparison page", 2, 2, 8, null, 5, ["website"]],
  ["task", "Launch announcement for existing customers", 0, 3, 2, null, 16, ["email"]],
  ["task", "Photographs of the new depot", 3, 3, 7, null, null, ["brand"]],
];
/** Days between start and due date. */
const SPAN: Record<string, number> = { epic: 48, story: 14, task: 9, improvement: 7, bug: 4 };
const COMMENTS: Record<string, [number, string][]> = {
  "Discount code is lost when the basket is edited": [
    [6, "Reproduced on the staging shop: add two items, apply the code, change a quantity. The total goes back to full price."],
    [4, "The basket is rebuilt on edit and the code is not copied across. Fix is small, I am adding a test for it."],
    [3, "This one goes out with the next release. Three customers have written in about it."],
  ],
  "Apple Pay sheet closes on slow connections": [[6, "Only below roughly 1 Mbps. Session creation takes longer than the sheet allows."]],
};

export async function seedProjects(): Promise<boolean> {
  const db = systemDb();
  const organization = await db.organization.findUniqueOrThrow({ where: { slug: "harbour-freight" } });
  const organizationId = organization.id;
  if (await db.project.count({ where: { organizationId } })) return false;
  const people = await db.organizationMember.findMany({ where: { organizationId }, orderBy: { id: "asc" }, include: { user: true } });
  const today = Math.floor(Date.now() / 86_400_000);

  const add = async (key: string, name: string, description: string, template: TemplateKey, lead: number, rows: Row[]) => {
    const project = await db.project.create({ data: { organizationId, key, name, description, leadId: people[lead]!.id, lastNumber: rows.length } });
    const statuses = [];
    for (const [position, [status, category]] of PROJECT_TEMPLATES[template].statuses.entries()) statuses.push(await db.issueStatus.create({ data: { organizationId, projectId: project.id, name: status, category, position, wipLimit: status === "In review" ? 3 : null } }));
    const ids: string[] = [];
    for (const [i, [type, title, column, priority, person, points, due, labels, epic]] of rows.entries()) {
      const status = statuses[column]!;
      const reporter = people[(i % 3) + 2]!.user;
      const createdAt = new Date(Date.now() - (rows.length - i) * 20 * 3_600_000);
      const actor = { organizationId, actorUserId: reporter.id, actorName: reporter.name };
      const issue = await db.issue.create({
        data: {
          organizationId, projectId: project.id, number: i + 1, type, title, statusId: status.id, priority, assigneeId: person === null ? null : people[person]!.id, points, labels, createdAt,
          parentId: epic === undefined ? null : ids[epic]!, startDate: due === null ? null : new Date((today + due - SPAN[type]!) * 86_400_000), dueDate: due === null ? null : new Date((today + due) * 86_400_000), rank: (i + 1) * 1024,
          reporterUserId: reporter.id, reporterName: reporter.name, resolvedAt: status.category === "DONE" ? new Date() : null,
        },
      });
      ids.push(issue.id);
      await db.issueHistory.create({ data: { ...actor, issueId: issue.id, field: "created", after: statuses[0]!.name, createdAt } });
      if (column > 0) await db.issueHistory.create({ data: { ...actor, issueId: issue.id, field: "status", before: statuses[0]!.name, after: status.name, createdAt: new Date(createdAt.getTime() + 3 * 3_600_000) } });
      for (const [author, body] of COMMENTS[title] ?? []) await db.issueComment.create({ data: { organizationId, issueId: issue.id, authorUserId: people[author]!.user.id, authorName: people[author]!.user.name, body } });
    }
    return ids;
  };
  const checkout = await add("SHOP", "Checkout", "Basket, payment and order confirmation for the online shop.", "software", 3, CHECKOUT);
  await add("TRACK", "Parcel tracking", "Where a parcel is and when it will arrive.", "software", 2, TRACKING);
  await add("LAUNCH", "Spring launch", "Campaign for the new next-day service.", "marketing", 7, LAUNCH);
  await db.issueLink.create({ data: { organizationId, sourceId: checkout[3]!, targetId: checkout[2]!, type: "blocks" } });
  return true;
}
