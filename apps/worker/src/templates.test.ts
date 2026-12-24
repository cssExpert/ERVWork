import { expect, it } from "vitest";
import { renderMail } from "./templates";

it("escapes names people choose and keeps the subject on one line", () => {
  const mail = renderMail({ template: "invitation", to: "a@b.test", workspace: "<img src=x>\r\nBcc: x", invitedBy: "Eve", role: "Viewer", url: "https://app.test/invite/1" });
  expect(mail.html).not.toContain("<img");
  expect(mail.subject).not.toMatch(/[\r\n]/);
  expect(mail.text).toContain("https://app.test/invite/1");
});
