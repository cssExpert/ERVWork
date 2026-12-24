import { expect, test } from "@playwright/test";
import { systemDb } from "@ervwork/database";
import { createWorkspace, TEST_PASSWORD } from "@ervwork/testing";
import { linkFromMail, signIn, uniqueEmail } from "./helpers";

test("invite a new person, who joins with the given role", async ({ page, browser }) => {
  const { organization, people } = await createWorkspace(["owner"]);
  const email = uniqueEmail();
  await signIn(page, people.owner.email);
  await page.goto(`/${organization.slug}/settings/members`);
  await page.getByRole("button", { name: "Invite someone" }).click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("combobox", { name: "Role", exact: true }).click();
  await page.getByRole("option", { name: "Viewer", exact: true }).click();
  await page.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByText("Viewer, invited by Test owner")).toBeVisible();

  const guest = await (await browser.newContext()).newPage();
  await guest.goto(await linkFromMail(email, /invited you/));
  await guest.getByRole("link", { name: "Create an account" }).click();
  await guest.getByLabel("Your name").fill("Nils Berg");
  await guest.getByLabel("Password").fill(TEST_PASSWORD);
  await guest.getByRole("button", { name: "Create account" }).click();
  await guest.getByRole("button", { name: "Join workspace" }).click();
  await expect(guest).toHaveURL(new RegExp(`/${organization.slug}/dashboard`));
  await expect(guest.getByText("You are here as Viewer.")).toBeVisible();

  await expect(guest.getByRole("link", { name: "Audit log" })).toHaveCount(0);
  for (const path of ["audit-log", "general", "security"]) {
    expect((await guest.goto(`/${organization.slug}/settings/${path}`))?.status(), path).toBe(404);
  }
});

test("another workspace looks as if it does not exist", async ({ page }) => {
  const [mine, theirs] = [await createWorkspace(["owner"]), await createWorkspace(["owner"])];
  const team = await systemDb().team.create({ data: { organizationId: theirs.organization.id, name: "Hidden team" } });
  await signIn(page, mine.people.owner.email);
  for (const path of [`/${theirs.organization.slug}/dashboard`, `/${theirs.organization.slug}/teams/${team.id}`, `/${mine.organization.slug}/teams/${team.id}`]) {
    expect((await page.goto(path))?.status(), path).toBe(404);
    await expect(page.getByText("Hidden team")).toHaveCount(0);
  }
  expect((await page.request.get(`/api/internal/search?workspace=${theirs.organization.slug}&q=hidden`)).status()).toBe(404);
});

test("create a team, add someone, change a role and see it in the audit log", async ({ page }) => {
  const { organization, people } = await createWorkspace(["owner", "developer"]);
  await signIn(page, people.owner.email);
  await page.goto(`/${organization.slug}/teams`);
  await page.getByRole("button", { name: "Create a team" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Dispatch");
  await page.getByRole("dialog").getByRole("button", { name: "Create team" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Dispatch" })).toBeVisible();
  await page.getByLabel("Add someone").fill("developer");
  await page.getByRole("button", { name: "Add Test developer" }).click();
  await expect(page.getByText("1 person")).toBeVisible();

  await page.goto(`/${organization.slug}/settings/members`);
  await page.getByRole("combobox", { name: "Role of Test developer", exact: true }).click();
  await page.getByRole("option", { name: "QA Engineer", exact: true }).click();
  await expect(page.getByText("Role of Test developer changed")).toBeVisible();
  await page.goto(`/${organization.slug}/settings/audit-log`);
  await expect(page.getByText("changed the role of Test developer from Developer to QA Engineer")).toBeVisible();
  await expect(page.getByText("added Test developer to Dispatch")).toBeVisible();
});

test("custom role and accent colour", async ({ page }) => {
  const { organization, people } = await createWorkspace(["owner"]);
  await signIn(page, people.owner.email);
  await page.goto(`/${organization.slug}/settings/roles`);
  await page.getByRole("button", { name: "Duplicate Viewer" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Release auditor");
  await page.getByLabel("Read the audit log").check();
  await page.getByRole("button", { name: "Save role" }).click();
  await expect(page.getByRole("heading", { name: "Release auditor" })).toBeVisible();

  await page.goto(`/${organization.slug}/settings/general`);
  await page.getByRole("button", { name: "Choose an accent colour" }).click();
  await page.getByRole("button", { name: "Teal" }).click();
  await expect(page.getByRole("textbox", { name: "Accent colour" })).toHaveValue("#0f766e");
  await page.keyboard.press("Escape");
  await page.getByRole("textbox", { name: "Accent colour" }).fill("#facc15");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Workspace saved")).toBeVisible();
  // A pale accent must not leave white text on yellow.
  await expect(page.getByRole("button", { name: "Save changes" })).toHaveCSS("color", "rgb(15, 23, 42)");
});

test("access tokens obey scope, and cookies do not work on the API", async ({ page, playwright }) => {
  const { people } = await createWorkspace(["owner"]);
  await signIn(page, people.owner.email);
  await page.goto("/account/tokens");
  await page.getByLabel("Name", { exact: true }).fill("Nightly export");
  await page.getByRole("button", { name: "Create token" }).click();
  const token = await page.getByLabel("Access token", { exact: true }).innerText();
  expect((await page.request.get("/api/v1/me")).status()).toBe(401);

  const api = await playwright.request.newContext({ baseURL: "http://localhost:3101", extraHTTPHeaders: { authorization: `Bearer ${token}` } });
  expect((await (await api.get("/api/v1/me")).json()).data.user.email).toBe(people.owner.email);
  expect((await (await api.get("/api/v1/members")).json()).data).toHaveLength(1);
  expect((await api.post("/api/v1/teams", { data: { name: "X", description: "" } })).status()).toBe(403);

  await page.getByRole("button", { name: "Revoke Nightly export" }).click();
  await page.getByRole("button", { name: "Revoke token" }).click();
  await expect(page.getByText("You have not created any.")).toBeVisible();
  expect((await api.get("/api/v1/me")).status()).toBe(401);
});

test("deleting a workspace needs its address", async ({ page }) => {
  const { organization, people } = await createWorkspace(["owner"]);
  await signIn(page, people.owner.email);
  await page.goto(`/${organization.slug}/settings/general`);
  const button = page.getByRole("button", { name: "Delete workspace" });
  await expect(button).toBeDisabled();
  await page.getByLabel(/to confirm/).fill(organization.slug);
  await button.click();
  await page.waitForURL("**/onboarding");
  expect((await page.goto(`/${organization.slug}/dashboard`))?.status()).toBe(404);
});

test("a long list can be searched", async ({ page }) => {
  const { people } = await createWorkspace(["owner"]);
  await signIn(page, people.owner.email);
  await page.goto("/account");
  await page.getByRole("combobox", { name: "Time zone" }).click();
  await page.keyboard.type("lisb");
  await expect(page.getByRole("option")).toHaveText(["Europe/Lisbon"]);
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Profile saved")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Time zone" })).toHaveText("Europe/Lisbon");
});
