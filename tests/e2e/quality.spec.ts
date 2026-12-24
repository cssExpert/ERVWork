import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { systemDb } from "@ervwork/database";
import { createSampleProject, createWorkspace } from "@ervwork/testing";
import { signIn } from "./helpers";

const PUBLIC = ["/login", "/register", "/forgot-password", "/reset-password?token=0123456789012345678901", "/verify-email?token=0123456789012345678901", "/invite/0123456789012345678901"];
const PRIVATE = ["dashboard", "teams", "settings/members", "settings/roles", "settings/security", "settings/audit-log", "settings/general", "my-work", "projects", "projects/WEB/board", "projects/WEB/list", "projects/WEB/timeline", "projects/WEB/summary", "projects/WEB/reports", "projects/WEB/reports?report=throughput", "projects/WEB/reports?report=duration", "projects/WEB/settings", "projects/WEB/board?issue=WEB-1", "issues/WEB-1"];
const ACCOUNT = ["/account", "/account/security", "/account/tokens", "/onboarding"];

for (const scheme of ["light", "dark"] as const) {
  for (const width of [360, 1280]) {
    test(`accessible and complete, ${scheme}, ${width}px`, async ({ browser }) => {
      test.setTimeout(90_000);
      const { organization, people } = await createWorkspace(["owner", "developer"]);
      const team = await systemDb().team.create({ data: { organizationId: organization.id, name: "Dispatch" } });
      await createSampleProject(organization.id);
      const page = await (await browser.newContext({ colorScheme: scheme, viewport: { width, height: 800 }, reducedMotion: "reduce" })).newPage();
      const problems: string[] = [];
      page.on("pageerror", (error) => problems.push(error.message));
      page.on("console", (message) => message.type() === "error" && problems.push(message.text()));

      const check = async (path: string) => {
        const response = await page.goto(path);
        expect(response?.status(), path).toBe(200);
        await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
        await expect(page).toHaveTitle(/\S+/);
        expect(await page.locator('meta[name="robots"]').getAttribute("content"), path).toContain("noindex");
        const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
        expect.soft(violations.map((v) => `${path} ${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${path} overflow`).toBeLessThanOrEqual(0);
      };
      for (const path of PUBLIC) await check(path);
      await signIn(page, people.owner.email);
      for (const path of [...PRIVATE, `teams/${team.id}`]) await check(`/${organization.slug}/${path}`);
      for (const path of ACCOUNT) await check(path);
      expect(problems).toEqual([]);
    });
  }
}

test("works from the keyboard", async ({ browser }) => {
  const page = await (await browser.newContext({ reducedMotion: "reduce" })).newPage();
  const { organization, people } = await createWorkspace(["owner"]);
  await signIn(page, people.owner.email);
  await page.goto(`/${organization.slug}/dashboard`);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog", { name: "Search and commands" })).toBeVisible();
  await page.keyboard.type("audit");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/audit-log/);
  await expect(page).toHaveTitle("Audit log · Test Workspace");
  await page.keyboard.press("Control+k");
  await page.keyboard.type("create a team");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Create a team" })).toBeVisible();
  await page.waitForTimeout(300); // let the dialog finish appearing before measuring contrast
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the sidebar remembers being collapsed, and navigation works on a phone", async ({ page }) => {
  const { organization, people } = await createWorkspace(["owner"]);
  await signIn(page, people.owner.email);
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
  await page.setViewportSize({ width: 360, height: 740 });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Teams" }).click();
  await expect(page).toHaveURL(new RegExp(`/${organization.slug}/teams`));
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
