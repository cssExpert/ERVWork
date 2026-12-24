import { expect, test, type Page } from "@playwright/test";
import { createSampleProject, createWorkspace } from "@ervwork/testing";
import { signIn } from "./helpers";

async function openBoard(page: Page) {
  const { organization, people } = await createWorkspace(["owner"]);
  await createSampleProject(organization.id);
  await signIn(page, people.owner.email);
  const base = `/${organization.slug}/projects/WEB`;
  await page.goto(`${base}/board`);
  return base;
}
const lane = (page: Page, name: string) => page.getByRole("region", { name: new RegExp(`^${name}, `) });
const card = (page: Page, ref: string) => page.locator(`[data-issue="${ref}"]`);

async function drag(page: Page, ref: string, to: string) {
  const from = (await card(page, ref).boundingBox())!;
  const target = (await lane(page, to).boundingBox())!;
  await page.mouse.move(from.x + 60, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(from.x + 90, from.y + 30, { steps: 4 });
  await page.mouse.move(target.x + target.width / 2, target.y + 80, { steps: 12 });
  await page.mouse.up();
}

test("creates a project and an issue from the interface", async ({ page }) => {
  const { people } = await createWorkspace(["owner"]);
  await signIn(page, people.owner.email);
  await page.getByRole("main").getByRole("button", { name: "Create a project" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Mobile app");
  await page.getByRole("dialog").getByRole("button", { name: "Create project" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Mobile app" })).toBeVisible();
  await lane(page, "In progress").getByRole("button", { name: "New issue in In progress" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Create issue" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByLabel("Title").fill("Offline mode");
  await dialog.getByRole("button", { name: /^Type/ }).click();
  await page.getByRole("menuitemradio", { name: "Story" }).click();
  await dialog.getByRole("button", { name: "Create issue" }).click();
  await expect(lane(page, "In progress").getByText("Offline mode")).toBeVisible();
});

test("moves a card with the mouse and keeps it there", async ({ page }) => {
  await openBoard(page);
  const saved = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/board"));
  await drag(page, "WEB-3", "Doing");
  await expect(lane(page, "Doing").locator('[data-issue="WEB-3"]')).toBeVisible();
  await saved;
  await page.reload();
  await expect(lane(page, "Doing").locator('[data-issue="WEB-3"]')).toBeVisible();
});

test("puts a card back when the move cannot be saved", async ({ page }) => {
  await openBoard(page);
  await page.route("**/board*", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  await drag(page, "WEB-3", "Doing");
  await expect(page.getByText(/WEB-3 was put back/)).toBeVisible();
  await expect(lane(page, "To do").locator('[data-issue="WEB-3"]')).toBeVisible();
});

test("moves a card with the keyboard", async ({ page }) => {
  await openBoard(page);
  await card(page, "WEB-3").focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(300);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(300);
  const saved = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/board"));
  await page.keyboard.press("Space");
  await saved;
  await page.reload();
  await expect(lane(page, "Doing").locator('[data-issue="WEB-3"]')).toBeVisible();
});

test("edits an issue in the drawer", async ({ page }) => {
  await openBoard(page);
  await card(page, "WEB-2").click();
  const drawer = page.getByRole("dialog");
  await expect(page).toHaveURL(/issue=WEB-2/);
  await drawer.getByRole("button", { name: /^Status: To do/ }).click();
  await page.getByRole("menuitemradio", { name: "Done" }).click();
  await expect(drawer.getByRole("button", { name: "Status: Done" })).toBeVisible();
  await drawer.getByLabel("Write a comment").fill("Copy approved");
  await drawer.getByRole("button", { name: "Add comment" }).click();
  await expect(drawer.getByText("Copy approved")).toBeVisible();
  await drawer.getByRole("button", { name: "History" }).click();
  await expect(drawer.getByText("changed the status from To do to Done")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).not.toHaveURL(/issue=/);
  await expect(lane(page, "Done").locator('[data-issue="WEB-2"]')).toBeVisible();
});

test("filters, changes several issues at once and draws the timeline", async ({ page }) => {
  const base = await openBoard(page);
  await page.getByRole("button", { name: "Type", exact: true }).click();
  await page.getByRole("menuitemradio", { name: "Task", exact: true }).click();
  await expect(card(page, "WEB-2")).toHaveCount(0);
  await expect(card(page, "WEB-3")).toBeVisible();
  await page.goto(`${base}/list`);
  await page.getByLabel("Select WEB-2").check();
  await page.getByLabel("Select WEB-3").check();
  await page.getByRole("button", { name: "Move to" }).click();
  await page.getByRole("menuitemradio", { name: "Doing" }).click();
  await expect(page.getByText("2 changed")).toBeVisible();
  await page.goto(`${base}/timeline`);
  await page.getByRole("button", { name: /^WEB-1 Relaunch, / }).click();
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Relaunch" })).toBeAttached();
});

test("only the board area scrolls, never the header above it", async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 420 });
  await openBoard(page);
  await expect(card(page, "WEB-3")).toBeAttached();
  const room = await page.getByRole("main").evaluate((main) => [main.scrollWidth - main.clientWidth, main.scrollHeight - main.clientHeight]);
  expect(room).toEqual([0, 0]);
  const heading = page.getByRole("heading", { level: 1 });
  const before = await heading.boundingBox();
  const board = page.getByRole("region", { name: "Board", exact: true });
  await board.hover();
  await page.mouse.wheel(600, 0);
  await expect.poll(() => board.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  expect(await heading.boundingBox()).toEqual(before);
});

test("the board map shows only when needed and scrolls the board", async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 600 });
  await openBoard(page);
  const map = page.getByRole("scrollbar", { name: "Board position" });
  const left = () => page.getByRole("region", { name: "Board", exact: true }).evaluate((element) => element.scrollLeft);
  await expect(map).toHaveAttribute("aria-valuenow", "0");
  const box = (await map.boundingBox())!;
  await page.mouse.move(box.x + 10, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width, box.y + 20, { steps: 6 });
  await page.mouse.up();
  await expect(map).toHaveAttribute("aria-valuenow", "100");
  expect(await left()).toBeGreaterThan(100);
  await map.focus();
  await page.keyboard.press("Home");
  await expect.poll(left).toBe(0);
  await page.setViewportSize({ width: 1600, height: 600 });
  await expect(map).toHaveCount(0);
});
