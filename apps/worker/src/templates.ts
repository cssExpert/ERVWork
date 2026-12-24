import { PRODUCT_NAME } from "@ervwork/config/brand";
import type { MailJob } from "@ervwork/core";

interface Message {
  subject: string;
  lines: string[];
  action?: { label: string; url: string };
  note: string;
}

function compose(job: MailJob): Message {
  switch (job.template) {
    case "verify-email":
      return {
        subject: `Confirm your email for ${PRODUCT_NAME}`,
        lines: [`Hello ${job.name},`, "Confirm this address to finish setting up your account. You will need the password you chose."],
        action: { label: "Confirm email", url: job.url },
        note: "The link works for 24 hours. If you did not register, ignore this message.",
      };
    case "account-exists":
      return {
        subject: `You already have a ${PRODUCT_NAME} account`,
        lines: [`Hello ${job.name},`, "Someone tried to register with this address, which already has an account. If that was you, sign in instead."],
        action: { label: "Sign in", url: job.loginUrl },
        note: `Forgotten your password? Reset it at ${job.resetUrl}`,
      };
    case "reset-password":
      return {
        subject: `Reset your ${PRODUCT_NAME} password`,
        lines: [`Hello ${job.name},`, "Use this link to choose a new password. Doing so signs you out everywhere."],
        action: { label: "Choose a new password", url: job.url },
        note: "The link works for one hour. If you did not ask for it, your password has not changed.",
      };
    case "password-changed":
      return {
        subject: `Your ${PRODUCT_NAME} password was changed`,
        lines: [`Hello ${job.name},`, "Your password was just changed and your other sessions were signed out. If that was you, there is nothing to do."],
        action: { label: "This was not me", url: job.resetUrl },
        note: "The link lets you reset your password.",
      };
    case "mention":
      return {
        subject: `${job.by} mentioned you on ${job.ref}: ${job.title}`,
        lines: [`Hello ${job.name},`, `${job.by} mentioned you on ${job.ref} ${job.title}.`, job.excerpt],
        action: { label: `Open ${job.ref}`, url: job.url },
        note: "You received this because someone wrote your name with an @.",
      };
    case "invitation":
      return {
        subject: `${job.invitedBy} invited you to ${job.workspace}`,
        lines: [`${job.invitedBy} invited you to join ${job.workspace} on ${PRODUCT_NAME} as ${job.role}.`],
        action: { label: "View invitation", url: job.url },
        note: "The invitation works for 7 days.",
      };
  }
}

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function renderMail(job: MailJob): { subject: string; text: string; html: string } {
  const { subject, lines, action, note } = compose(job);
  const text = [...lines, action ? `${action.label}: ${action.url}` : "", note].filter(Boolean).join("\n\n");
  const paragraph = (line: string, colour = "#0f172a") => `<p style="margin:0 0 16px;color:${colour}">${escape(line)}</p>`;
  const html = `<!doctype html><html lang="en"><body style="margin:0;padding:32px 16px;background:#fff;font:15px/1.55 Inter,Helvetica,Arial,sans-serif">
<div style="max-width:480px;margin:0 auto;padding-left:20px;border-left:3px double #4f46e5">
<p style="margin:0 0 24px;font-weight:600;color:#0f172a">${PRODUCT_NAME}</p>${lines.map((l) => paragraph(l)).join("")}
${action ? `<p style="margin:0 0 24px"><a href="${escape(action.url)}" style="color:#4f46e5;font-weight:600">${escape(action.label)}</a></p>` : ""}${paragraph(note, "#475569")}
</div></body></html>`;
  // Header injection: subjects contain names that people choose.
  return { subject: subject.replace(/[\r\n]+/g, " "), text, html };
}
