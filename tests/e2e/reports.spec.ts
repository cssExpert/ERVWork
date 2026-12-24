import { expect, test, type Page } from "@playwright/test";
import { createSampleProject, createWorkspace } from "@ervwork/testing";
import { signIn } from "./helpers";

async function open(page: Page, view: string) {
  const { organization, people } = await createWorkspace(["owner"]);
  await createSampleProject(organization.id);
  await signIn(page, people.owner.email);
  await page.goto(`/${organization.slug}/projects/WEB/${view}`);
}

test("the summary shows real figures, follows filters and leads to the issues behind them", async ({ page }) => {
  await open(page, "summary");
  await expect(page.getByRole("list", { name: "This week" })).toContainText("3 created");
  await expect(page.getByRole("list", { name: "This week" })).toContainText("1 due soon");
  const status = page.getByRole("region", { name: "Status overview" });
  await expect(status.getByRole("link", { name: /To do 3/ })).toBeVisible();
  await page.getByRole("button", { name: "Type", exact: true }).click();
  await page.getByRole("menuitemradio", { name: "Story" }).click();
  await expect(status.getByRole("link", { name: /To do 1/ })).toBeVisible();
  await status.getByRole("link", { name: /To do 1/ }).click();
  await expect(page).toHaveURL(/list\?.*type=story.*status=|list\?.*status=.*type=story/);
  await expect(page.getByRole("row", { name: /WEB-2/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /WEB-3/ })).toHaveCount(0);
});

test("switches between reports, as a chart and as a table", async ({ page }) => {
  await open(page, "reports");
  await expect(page.getByRole("region", { name: "Issues by assignee" })).toContainText("Unassigned");
  await page.getByRole("button", { name: /^Report:/ }).click();
  await page.getByRole("menuitemradio", { name: "Created and finished" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Created and finished", exact: true })).toBeVisible();
  await expect(page.locator(".recharts-bar-rectangle").first()).toBeAttached();
  await page.getByRole("button", { name: "Show as table" }).click();
  await expect(page.getByRole("row")).toHaveCount(13);
  await expect(page.getByRole("row").last()).toContainText("3");
  await page.getByRole("button", { name: /^Period:/ }).click();
  await page.getByRole("menuitemradio", { name: "Last 4 weeks" }).click();
  await expect(page.getByRole("row")).toHaveCount(5);
});
