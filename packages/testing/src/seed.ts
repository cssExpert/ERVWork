import { hashPassword } from "@ervwork/auth";
import { systemDb } from "@ervwork/database";
import { seedProjects } from "./seed-projects";

/** Development data. Safe to run repeatedly; refuses production. */
const PEOPLE = [
  ["Meera Nair", "owner"], ["Tomasz Zielinski", "admin"], ["Adaeze Obi", "project_manager"], ["Jonas Lindqvist", "team_lead"],
  ["Priya Raman", "developer"], ["Mateo Rojas", "developer"], ["Hana Sato", "qa_engineer"], ["Claire Dubois", "designer"],
  ["Yusuf Demir", "business_analyst"], ["Ruth Abrams", "stakeholder"],
] as const;
const TEAMS = [
  ["Checkout", "Cart, payment and order confirmation.", [3, 4, 6, 7]],
  ["Platform", "Infrastructure, observability and developer tooling.", [1, 5]],
  ["Discovery", "Research and requirements for upcoming quarters.", [2, 7, 8]],
] as const;

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("The development seed must not run in production");
  const db = systemDb();
  if (await db.organization.findUnique({ where: { slug: "harbour-freight" } })) {
    return console.log((await seedProjects()) ? "Added sample projects." : "Already seeded.");
  }
  const passwordHash = await hashPassword("harbour-dev-password");
  await db.$transaction(async (tx) => {
    const organization = await tx.organization.create({ data: { name: "Harbour Freight Co.", slug: "harbour-freight" } });
    const organizationId = organization.id;
    const memberIds: string[] = [];
    const [ownerName] = PEOPLE[0];
    let owner = { id: "", email: "" };
    for (const [name, systemRole] of PEOPLE) {
      const email = `${name.split(" ")[0]!.toLowerCase()}@harbour.test`;
      const user = await tx.user.create({ data: { name, email, passwordHash, emailVerifiedAt: new Date(), timeZone: "Europe/London" } });
      if (systemRole === "owner") owner = user;
      memberIds.push((await tx.organizationMember.create({ data: { organizationId, userId: user.id, systemRole } })).id);
    }
    const log = (action: string, targetType: string, targetId: string, targetName: string) =>
      tx.auditLog.create({ data: { organizationId, actorId: owner.id, actorName: ownerName, actorEmail: owner.email, action, targetType, targetId, targetName } });
    await log("workspace.created", "workspace", organizationId, organization.name);
    for (const [name, description, indexes] of TEAMS) {
      const team = await tx.team.create({ data: { organizationId, name, description } });
      await tx.teamMember.createMany({ data: indexes.map((i) => ({ organizationId, teamId: team.id, memberId: memberIds[i]! })) });
      await log("team.created", "team", team.id, name);
    }
  });
  await seedProjects();
  console.log("Seeded. Sign in as meera@harbour.test with harbour-dev-password");
}

main().then(() => process.exit(0), (error) => { console.error(error); process.exit(1); });
