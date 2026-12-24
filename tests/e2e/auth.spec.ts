import { expect, test } from "@playwright/test";
import { currentStep, totpAt } from "@ervwork/auth";
import { createWorkspace, createUser, TEST_PASSWORD } from "@ervwork/testing";
import { linkFromMail, signIn, uniqueEmail } from "./helpers";

test("register, confirm by email and create a workspace", async ({ page }) => {
  const email = uniqueEmail();
  await page.goto("/register");
  await page.getByLabel("Your name").fill("Ines Moreau");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Use at least 12 characters")).toBeVisible();
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(email)).toBeVisible();

  await page.goto(await linkFromMail(email, /Confirm your email/));
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Confirm and sign in" }).click();
  await page.waitForURL("**/onboarding");

  const name = `Moreau ${email.slice(0, 8)}`;
  await page.getByLabel("Name").fill(name);
  await expect(page.getByLabel("Address")).toHaveValue(name.toLowerCase().replace(" ", "-"));
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(page.getByRole("button", { name: new RegExp(`${name}.*switch workspace`) })).toBeVisible();
  await expect(page.getByText("You are the only member.")).toBeVisible();
});

test("reset a forgotten password and lose the old session", async ({ page, browser }) => {
  const { people } = await createWorkspace(["owner"]);
  const other = await (await browser.newContext()).newPage();
  await signIn(other, people.owner.email);

  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(people.owner.email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await page.goto(await linkFromMail(people.owner.email, /Reset your/));
  await page.getByLabel("New password").fill("an entirely new password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("Your password was changed.")).toBeVisible();

  await other.reload();
  await expect(other).toHaveURL(/\/login/);
  await signIn(page, people.owner.email, "an entirely new password");
  await expect(page).toHaveURL(/\/dashboard/);
});

test("two-factor guards every page until the code is entered", async ({ page, browser }) => {
  const { organization, people } = await createWorkspace(["owner"]);
  await signIn(page, people.owner.email);
  await page.goto("/account/security");
  await page.getByRole("button", { name: "Turn on two-factor" }).click();
  const secret = await page.getByLabel("Setup key").innerText();
  await page.getByLabel("Code").fill(totpAt(secret, currentStep() - 1));
  await page.getByRole("button", { name: "Confirm code" }).click();
  const items = page.getByRole("list", { name: "Recovery codes" }).getByRole("listitem");
  await expect(items).toHaveCount(10);
  const recovery = await items.allInnerTexts();

  const second = await (await browser.newContext()).newPage();
  await signIn(second, people.owner.email);
  await second.goto(`/${organization.slug}/teams`);
  await expect(second).toHaveURL(/\/two-factor/);
  expect((await second.request.get(`/api/internal/search?workspace=${organization.slug}&q=te`)).status()).toBe(401);
  await second.getByLabel("Code").fill("000000");
  await second.getByRole("button", { name: "Continue" }).click();
  await expect(second.getByText("That code is incorrect")).toBeVisible();
  await second.getByLabel("Code").fill(recovery[0]!);
  await second.getByRole("button", { name: "Continue" }).click();
  await expect(second).toHaveURL(new RegExp(`/${organization.slug}/teams`));
});

test("wrong passwords and outside return links are refused", async ({ page }) => {
  const user = await createUser();
  await page.goto("/login?next=//evil.example");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("The email or password is incorrect")).toBeVisible();
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("http://localhost:3101/onboarding");
});

test("signing out ends the session on the server", async ({ page, context }) => {
  const { organization, people } = await createWorkspace(["viewer"]);
  await signIn(page, people.viewer.email);
  const stolen = await context.cookies();
  await page.getByRole("button", { name: /account menu/ }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await page.waitForURL("**/login");
  await context.addCookies(stolen);
  await page.goto(`/${organization.slug}/dashboard`);
  await expect(page).toHaveURL(/\/login\?next=/);
});

test("the password can be shown, and sign-in fields are comfortably tall", async ({ page }) => {
  await page.goto("/login");
  const password = page.getByLabel("Password");
  for (const field of [page.getByLabel("Email"), password]) expect((await field.boundingBox())!.height).toBeGreaterThanOrEqual(46);
  await password.fill("visible words");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(password).toHaveAttribute("type", "password");
});
