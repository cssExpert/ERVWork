import { randomUUID } from "node:crypto";
import { hashPassword } from "@ervwork/auth";
import { systemDb } from "@ervwork/database";

export const TEST_PASSWORD = "a long test password";
let passwordHash: Promise<string> | undefined;

export async function createUser(overrides: { name?: string; email?: string; emailVerifiedAt?: Date | null } = {}) {
  return systemDb().user.create({
    data: {
      name: "Test Person",
      email: `${randomUUID()}@example.test`,
      emailVerifiedAt: new Date(),
      passwordHash: await (passwordHash ??= hashPassword(TEST_PASSWORD)),
      ...overrides,
    },
  });
}

/** A workspace with one member per given system role, created independently of every other test. */
export async function createWorkspace<R extends string>(roles: readonly R[]) {
  const db = systemDb();
  const organization = await db.organization.create({ data: { name: "Test Workspace", slug: `t-${randomUUID()}` } });
  const people = {} as Record<R, { userId: string; memberId: string; email: string }>;
  for (const role of roles) {
    const user = await createUser({ name: `Test ${role}` });
    const member = await db.organizationMember.create({ data: { organizationId: organization.id, userId: user.id, systemRole: role } });
    people[role] = { userId: user.id, memberId: member.id, email: user.email };
  }
  return { organization, people };
}

/** A project WEB with an epic, a dated story inside it and a plain task, in columns To do, Doing and Done. */
export async function createSampleProject(organizationId: string) {
  const db = systemDb();
  const member = await db.organizationMember.findFirstOrThrow({ where: { organizationId }, include: { user: true }, orderBy: { id: "asc" } });
  const project = await db.project.create({ data: { organizationId, key: "WEB", name: "Website", lastNumber: 3, leadId: member.id } });
  const [todo, doing, done] = await Promise.all((["TODO", "IN_PROGRESS", "DONE"] as const).map((category, position) => db.issueStatus.create({ data: { organizationId, projectId: project.id, name: ["To do", "Doing", "Done"][position]!, category, position } })));
  const base = { organizationId, projectId: project.id, statusId: todo!.id, reporterUserId: member.userId, reporterName: member.user.name };
  const day = (offset: number) => new Date((Math.floor(Date.now() / 86_400_000) + offset) * 86_400_000);
  const epic = await db.issue.create({ data: { ...base, number: 1, type: "epic", title: "Relaunch", rank: 1024, assigneeId: member.id } });
  await db.issue.create({ data: { ...base, number: 2, type: "story", title: "Write the front page", rank: 2048, parentId: epic.id, startDate: day(-3), dueDate: day(4), labels: ["copy"], priority: 1 } });
  await db.issue.create({ data: { ...base, number: 3, type: "task", title: "Choose photographs", rank: 3072 } });
  return { project, statuses: { todo: todo!, doing: doing!, done: done! } };
}
