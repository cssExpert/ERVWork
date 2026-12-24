import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { createSampleProject, createWorkspace } from "@ervwork/testing";
import { linkFromMail, signIn } from "./helpers";

// A 2 x 2 picture.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEklEQVR4nGM0TpvJwMDAxAAGAA4cATajqltSAAAAAElFTkSuQmCC", "base64");

async function openIssue(page: Page) {
  const workspace = await createWorkspace(["owner", "developer"]);
  await createSampleProject(workspace.organization.id);
  await signIn(page, workspace.people.owner.email);
  await page.goto(`/${workspace.organization.slug}/projects/WEB/board`);
  await page.locator('[data-issue="WEB-3"]').click();
  const drawer = page.getByRole("dialog", { name: "WEB-3" });
  await expect(drawer.getByRole("textbox", { name: "Write a comment" })).toBeVisible();
  return { ...workspace, drawer };
}

test("formats a description, and the formatting survives a reload", async ({ page }) => {
  const { drawer } = await openIssue(page);
  await drawer.getByRole("button", { name: "Add a description" }).click();
  const editor = drawer.getByRole("textbox", { name: "Description" });
  await editor.press("ControlOrMeta+a");
  await page.keyboard.type("## Goal\nShip ");
  await drawer.getByRole("region", { name: "Description" }).getByRole("button", { name: "Bold" }).click();
  await page.keyboard.type("today");
  await page.keyboard.press("Enter");
  await drawer.getByRole("region", { name: "Description" }).getByRole("button", { name: "Checklist" }).click();
  await page.keyboard.type("Pick a font");
  await drawer.getByRole("button", { name: "Save description" }).click();
  await expect(editor).toBeHidden();
  await page.reload();
  const saved = drawer.getByRole("region", { name: "Description" });
  await expect(saved.getByRole("heading", { name: "Goal" })).toBeVisible();
  await expect(saved.locator("strong")).toHaveText("today");
  await expect(saved.getByRole("listitem")).toHaveText("To do: Pick a font");
});

test("mentions someone, who gets an email that opens the issue", async ({ page }) => {
  const { drawer, people, organization } = await openIssue(page);
  await drawer.getByRole("textbox", { name: "Write a comment" }).click();
  await page.keyboard.type("Please check, @devel");
  await expect(page.getByRole("option", { name: "Test developer" })).toBeVisible();
  await page.keyboard.press("Enter");
  await page.keyboard.type(" thanks");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(drawer.getByRole("listitem").locator(".mention")).toHaveText("@Test developer");
  const link = await linkFromMail(people.developer.email, /Test owner mentioned you on WEB-3/);
  expect(new URL(link).pathname).toBe(`/${organization.slug}/issues/WEB-3`);
});

test("Escape leaves the editor before it closes the issue, so writing is not lost", async ({ page }) => {
  const { drawer } = await openIssue(page);
  const editor = drawer.getByRole("textbox", { name: "Write a comment" });
  await editor.click();
  await page.keyboard.type("Half a thought @devel");
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toBeHidden();
  await expect(editor).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(editor).not.toBeFocused();
  await expect(editor).toContainText("Half a thought");
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
});

test("attaches, views, downloads and deletes files", async ({ page }) => {
  const { drawer } = await openIssue(page);
  const section = drawer.getByRole("region", { name: "Attachments" });
  await section.locator('input[type="file"]').setInputFiles([{ name: "plan.png", mimeType: "image/png", buffer: PNG }, { name: "page.html", mimeType: "text/html", buffer: Buffer.from("<script>alert(1)</script>") }]);
  await expect(section.getByRole("listitem")).toHaveCount(2);
  await section.getByRole("button", { name: "View plan.png" }).click();
  const picture = page.getByRole("dialog", { name: "plan.png" }).getByRole("img", { name: "plan.png" });
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(2);
  await page.keyboard.press("Escape");
  const download = page.waitForEvent("download");
  await section.getByRole("link", { name: "Download page.html" }).click();
  expect((await download).suggestedFilename()).toBe("page.html");
  await section.getByRole("button", { name: "Delete page.html" }).click();
  await page.getByRole("button", { name: "Delete file" }).click();
  await expect(section.getByRole("listitem")).toHaveCount(1);
});

test("a pasted picture lands in the comment", async ({ page }) => {
  const { drawer } = await openIssue(page);
  const editor = drawer.getByRole("textbox", { name: "Write a comment" });
  await editor.click();
  await editor.evaluate((element, base64) => {
    const data = new DataTransfer();
    data.items.add(new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], "shot.png", { type: "image/png" }));
    element.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }, PNG.toString("base64"));
  await expect(editor.locator("img")).toHaveAttribute("alt", "shot.png");
  await drawer.getByRole("button", { name: "Add comment" }).click();
  await expect(drawer.getByRole("region", { name: "Activity" }).getByRole("listitem").getByRole("img", { name: "shot.png" })).toBeVisible();
  await expect(drawer.getByRole("button", { name: "View shot.png" })).toBeVisible();
});

test("files stay inside their workspace and never run as pages", async ({ page, browser }) => {
  const { drawer, organization } = await openIssue(page);
  const uploaded = page.waitForResponse((r) => r.url().includes("/api/internal/files?") && r.request().method() === "POST");
  await drawer.getByRole("region", { name: "Attachments" }).locator('input[type="file"]').setInputFiles({ name: "x.html", mimeType: "text/html", buffer: Buffer.from("<h1>x</h1>") });
  const response = await uploaded;
  const url = `/api/internal/files/${(await response.json()).id}`;
  const own = await page.request.get(`${url}?workspace=${organization.slug}`);
  expect(own.headers()).toMatchObject({ "content-type": "application/octet-stream", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox" });
  expect(own.headers()["content-disposition"]).toMatch(/^attachment/);
  expect((await page.request.post(response.url(), { data: "x", headers: { origin: "https://evil.test" } })).status()).toBe(403);
  expect((await page.request.post(response.url(), { data: Buffer.alloc(26 * 1_048_576), headers: { origin: "http://localhost:3101" } })).status()).toBe(422);

  const other = await createWorkspace(["owner"]);
  const stranger = await (await browser.newContext({ baseURL: "http://localhost:3101" })).newPage();
  expect((await stranger.request.get(`${url}?workspace=${organization.slug}`)).status()).toBe(401);
  await signIn(stranger, other.people.owner.email);
  for (const slug of [organization.slug, other.organization.slug]) expect((await stranger.request.get(`${url}?workspace=${slug}`)).status()).toBe(404);
});

test("files chosen while creating an issue are attached to it", async ({ page }) => {
  const { drawer } = await openIssue(page);
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await page.getByRole("banner").or(page.getByRole("navigation")).getByRole("button", { name: /^New issue/ }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill("With a file");
  await dialog.getByRole("textbox", { name: "Description" }).fill("Details inside");
  await dialog.getByLabel("Attach files").and(dialog.locator('input')).setInputFiles({ name: "brief.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });
  await expect(dialog.getByRole("list", { name: "Files to attach" })).toContainText("brief.pdf");
  await dialog.getByRole("button", { name: "Create issue" }).click();
  const card = page.locator('[data-issue="WEB-4"]');
  await expect(card).toContainText("1 files");
  await card.click();
  await expect(page.getByRole("dialog", { name: "WEB-4" }).getByRole("region", { name: "Description" })).toContainText("Details inside");
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`writing has no accessibility violations (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    const { drawer } = await openIssue(page);
    await drawer.getByRole("region", { name: "Attachments" }).locator('input[type="file"]').setInputFiles({ name: "plan.png", mimeType: "image/png", buffer: PNG });
    await expect(drawer.getByRole("button", { name: "View plan.png" })).toBeVisible();
    await drawer.getByRole("button", { name: "Add a description" }).click();
    await drawer.getByRole("textbox", { name: "Description" }).click();
    await page.keyboard.type("- [ ] ");
    await page.keyboard.type("[] Task @devel");
    await expect(page.getByRole("listbox")).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
  });
}

test("the list of people is not cut off by the new issue dialog, and a click picks someone", async ({ page }) => {
  const { drawer } = await openIssue(page);
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await page.getByRole("button", { name: "New issue" }).first().click();
  const dialog = page.getByRole("dialog", { name: "New issue" });
  for (const height of [900, 420]) {
    await page.setViewportSize({ width: 1280, height });
    await dialog.getByRole("textbox", { name: "Description" }).click();
    await page.keyboard.type("@");
    const last = page.getByRole("option").last();
    await expect(last).toBeInViewport({ ratio: 1 });
    const name = (await last.innerText()).split("\n").pop()!;
    const onTop = await last.evaluate((el) => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.left + r.width / 2, r.bottom - 3)); });
    expect(onTop).toBe(true);
    await last.click();
    await expect(dialog.locator(".mention").last()).toHaveText(`@${name}`);
  }
  await expect(dialog).toBeVisible();
});

test("changes the reporter, and the list shows it", async ({ page }) => {
  const { drawer, organization } = await openIssue(page);
  await drawer.getByRole("button", { name: /^Reporter/ }).click();
  await page.getByRole("menuitemradio", { name: "Test developer" }).click();
  await expect(drawer.getByRole("button", { name: /^Reporter/ })).toContainText("Test developer");
  await drawer.getByRole("button", { name: "History" }).click();
  await expect(drawer.getByText("changed the reporter from Test owner to Test developer")).toBeVisible();
  await page.goto(`/${organization.slug}/projects/WEB/list?q=WEB-3`);
  await expect(page.getByRole("columnheader", { name: "Reporter" })).toBeVisible();
  await expect(page.getByRole("row", { name: /WEB-3/ })).toContainText("Test developer");
});

test("a picture attached to a new issue shows in its description before and after saving", async ({ page }) => {
  const { drawer } = await openIssue(page);
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await page.getByRole("button", { name: "New issue" }).first().click();
  const dialog = page.getByRole("dialog", { name: "New issue" });
  await dialog.getByLabel("Title").fill("With a screenshot");
  const editor = dialog.getByRole("textbox", { name: "Description" });
  await editor.fill("It looks like this");
  const attach = dialog.getByLabel("Attach files").and(dialog.locator("input"));
  await attach.setInputFiles([{ name: "shot.png", mimeType: "image/png", buffer: PNG }, { name: "broken.png", mimeType: "image/png", buffer: Buffer.from("not a picture") }]);
  const inText = editor.locator('img[alt="shot.png"]');
  await expect.poll(() => inText.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(2);
  await expect(dialog.getByRole("list", { name: "Files to attach" }).getByRole("listitem")).toHaveText(["broken.png"]);
  await page.keyboard.type("Seen twice today");
  await expect(editor).toContainText("Seen twice today");
  await expect(inText).toHaveCount(1);
  await dialog.getByRole("button", { name: "Create issue" }).click();
  await expect(dialog).toBeHidden();
  await page.locator('[data-issue="WEB-4"]').click();
  const issue = page.getByRole("dialog", { name: "WEB-4" });
  const enlarge = issue.getByRole("region", { name: "Description" }).getByRole("button", { name: "Enlarge shot.png" });
  await expect.poll(() => enlarge.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(2);
  await enlarge.click();
  const full = page.getByRole("dialog", { name: "shot.png" });
  await expect(full.getByRole("button", { name: "Close" })).toBeFocused();
  // A press in the first moment does nothing, as the test below explains.
  await expect(async () => { await page.keyboard.press("Escape"); await expect(full).toBeHidden({ timeout: 1000 }); }).toPass();
  await expect(issue).toBeVisible();
  await issue.getByRole("button", { name: "Delete shot.png" }).click();
  await page.getByRole("button", { name: "Delete file" }).click();
  await page.reload();
  await expect(issue.getByRole("region", { name: "Description" })).toContainText("shot.png is not available");
});

test("Escape for a picture never closes the issue behind it, however early it is pressed", async ({ page }) => {
  const { drawer } = await openIssue(page);
  await drawer.getByRole("region", { name: "Attachments" }).locator('input[type="file"]').setInputFiles({ name: "plan.png", mimeType: "image/png", buffer: PNG });
  const view = drawer.getByRole("button", { name: "View plan.png" });
  await expect(view).toBeVisible();
  // Focus reaches a new dialog a moment before the dialog takes over the Escape key.
  await page.evaluate(() => document.addEventListener("focusin", ({ target }) => target?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })), { once: true }));
  await view.evaluate((button: HTMLButtonElement) => button.click());
  const picture = page.getByRole("dialog", { name: "plan.png" });
  await expect(picture.getByRole("button", { name: "Close" })).toBeFocused();
  await page.waitForTimeout(400); // longer than the closing animation
  await expect(picture).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(picture).toBeHidden();
  await expect(drawer).toBeVisible();
});
