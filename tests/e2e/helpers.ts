import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "@ervwork/testing";

const MAILPIT = "http://localhost:58025/api/v1";
export const uniqueEmail = () => `${randomUUID()}@example.test`;

/** Waits for the worker to deliver, then returns the first link in the newest message. */
export async function linkFromMail(to: string, subject: RegExp): Promise<string> {
  let link = "";
  await expect(async () => {
    const found = await (await fetch(`${MAILPIT}/search?query=${encodeURIComponent(`to:"${to}"`)}`)).json();
    const message = found.messages.find((m: { Subject: string }) => subject.test(m.Subject));
    expect(message).toBeTruthy();
    const { Text } = await (await fetch(`${MAILPIT}/message/${message.ID}`)).json();
    link = /https?:\/\/\S+/.exec(Text)![0];
  }).toPass({ timeout: 15_000 });
  return link;
}

export async function signIn(page: Page, email: string, password = TEST_PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
}
