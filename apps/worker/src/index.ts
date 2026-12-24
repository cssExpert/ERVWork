import { Worker } from "bullmq";
import { createTransport } from "nodemailer";
import { env } from "@ervwork/config";
import { createRedis, MAIL_QUEUE, type MailJob } from "@ervwork/core";
import { renderMail } from "./templates";

const { SMTP_URL, MAIL_FROM } = env();
const transport = createTransport(SMTP_URL);

const mail = new Worker<MailJob>(
  MAIL_QUEUE,
  async (job) => {
    await transport.sendMail({ from: MAIL_FROM, to: job.data.to, ...renderMail(job.data) });
  },
  { connection: createRedis(true), concurrency: 5 },
);

// Never log job data: it contains live links.
mail.on("failed", (job, error) => console.error(`mail ${job?.id} (${job?.name}) attempt ${job?.attemptsMade} failed: ${error.message}`));
mail.on("ready", () => console.log("worker ready"));

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => void mail.close().then(() => process.exit(0)));
}
