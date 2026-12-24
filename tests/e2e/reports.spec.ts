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

test("the overview draws its trends, and the details sort and page", async ({ page }) => {
  await open(page, "reports?type=task");
  const creation = page.getByRole("region", { name: "Creation trend", exact: true });
  await expect(creation.locator(".recharts-bar-rectangle").first()).toBeAttached();
  await creation.getByRole("button", { name: "Show as table" }).click();
  await expect(creation.getByRole("row")).toHaveCount(31);
  await expect(page.getByRole("region", { name: "Cycle time", exact: true })).toContainText("Nothing was finished");
  await page.goto(page.url().replace("?type=task", ""));
  const details = page.getByRole("region", { name: "Issue details", exact: true });
  await expect(details.getByRole("row").nth(1)).toContainText("WEB-1");
  await details.getByRole("link", { name: "Priority" }).click();
  await expect(details.getByRole("columnheader", { name: "Priority" })).toHaveAttribute("aria-sort", "ascending");
  await expect(details.getByRole("row").nth(1)).toContainText("WEB-2");
  await expect(details).toContainText("1 to 3 of 3");
});

test("the summary shows activity with comments, and opens it large", async ({ page }) => {
  await open(page, "board?issue=WEB-3");
  const drawer = page.getByRole("dialog", { name: "WEB-3" });
  await drawer.getByRole("textbox", { name: "Write a comment" }).click();
  await page.keyboard.type("Use the harbour pictures");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(drawer.getByRole("button", { name: "Comments 1" })).toBeVisible();
  await page.goto(page.url().replace(/board.*/, "summary"));
  const activity = page.getByRole("region", { name: "Recent activity", exact: true });
  await expect(activity).toContainText("Use the harbour pictures");
  await expect(activity.getByRole("heading", { name: "Today" })).toBeVisible();
  await activity.getByRole("button", { name: "Expand recent activity" }).click();
  await expect(page.getByRole("dialog", { name: "Recent activity" })).toContainText("Use the harbour pictures");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("region", { name: "Epic progress" })).toContainText("100%");
  await page.getByRole("region", { name: "Priority breakdown" }).getByRole("link", { name: "Urgent: 1 issue" }).click();
  await expect(page).toHaveURL(/list\?priority=1/);
});
