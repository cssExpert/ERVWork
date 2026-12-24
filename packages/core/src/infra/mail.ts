import { Queue } from "bullmq";
import { redis } from "./redis";

export const MAIL_QUEUE = "mail";

export type MailJob = { to: string } & (
  | { template: "verify-email"; name: string; url: string }
  | { template: "account-exists"; name: string; loginUrl: string; resetUrl: string }
  | { template: "reset-password"; name: string; url: string }
  | { template: "password-changed"; name: string; resetUrl: string }
  | { template: "mention"; name: string; by: string; ref: string; title: string; excerpt: string; url: string }
  | { template: "invitation"; workspace: string; invitedBy: string; role: string; url: string }
);

const store = globalThis as unknown as { ervworkMail?: Queue<MailJob> };

/** Call after the database transaction commits. Jobs hold live links, so finished ones are removed. */
export async function sendMail(job: MailJob): Promise<void> {
  const queue = (store.ervworkMail ??= new Queue<MailJob>(MAIL_QUEUE, { connection: redis() }));
  await queue.add(job.template, job, {
    attempts: 5,
    backoff: { type: "exponential", delay: 5_000 },
    removeOnComplete: true,
    removeOnFail: { age: 86_400 },
  });
}
