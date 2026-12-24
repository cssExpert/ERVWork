import { randomUUID } from "node:crypto";
import { withTenant, type Tx } from "@ervwork/database";
import { MAX_ATTACHMENTS, MAX_FILE_BYTES } from "@ervwork/validation";
import { requirePermission, type TenantContext } from "../context";
import { AppError, notFound } from "../errors";
import { readPicture } from "../infra/pictures";
import { deleteObjects, getObject, putObject } from "../infra/storage";
import { issueScope } from "../projects/access";
import { loadIssue } from "./shared";

const keyOf = (organizationId: string, id: string) => `${organizationId}/${id}`;
const previewOf = (key: string) => `${key}-preview`;

async function assertRoom(tx: Tx, ctx: TenantContext, issueId: string) {
  await loadIssue(tx, ctx, issueId);
  if ((await tx.issueAttachment.count({ where: { organizationId: ctx.organization.id, issueId } })) >= MAX_ATTACHMENTS) throw new AppError("CONFLICT", `An issue can hold ${MAX_ATTACHMENTS} files`);
}

/** Whoever may comment may attach. The file is stored first, so a row never points at nothing. */
export async function addAttachment(ctx: TenantContext, input: { id?: string; issueId: string; name: string; body: Buffer }) {
  requirePermission(ctx, "issue.comment");
  const { id = randomUUID(), issueId, name, body } = input;
  if (body.length === 0) throw new AppError("INVALID", `${name} is empty`);
  if (body.length > MAX_FILE_BYTES) throw new AppError("INVALID", `${name} is larger than ${MAX_FILE_BYTES / 1_048_576} MB`);
  const organizationId = ctx.organization.id;
  await withTenant(organizationId, async (tx) => {
    await assertRoom(tx, ctx, issueId);
    // Checked before anything is stored, so a chosen id can never replace the contents of another file.
    if (await tx.issueAttachment.count({ where: { organizationId, id } })) throw new AppError("CONFLICT", "That file was already added");
  });
  const key = keyOf(organizationId, id);
  const picture = await readPicture(body);
  try {
    await putObject(key, body);
    if (picture) await putObject(previewOf(key), picture.preview);
    await withTenant(organizationId, async (tx) => {
      // Locks the issue, so parallel uploads cannot pass the limit together.
      await tx.issue.update({ where: { organizationId_id: { organizationId, id: issueId } }, data: { updatedAt: new Date() } });
      await assertRoom(tx, ctx, issueId);
      await tx.issueAttachment.create({ data: { id, organizationId, issueId, name, size: body.length, uploaderUserId: ctx.user.id, uploaderName: ctx.user.name, imageType: picture?.type, width: picture?.width, height: picture?.height } });
      await tx.issueHistory.create({ data: { organizationId, issueId, actorUserId: ctx.user.id, actorName: ctx.user.name, field: "attachment", after: name } });
    });
  } catch (error) {
    await deleteObjects([key, previewOf(key)]);
    throw error;
  }
  return { id, name, width: picture?.width ?? null, height: picture?.height ?? null, image: picture !== null };
}

async function findAttachment(tx: Tx, ctx: TenantContext, id: string) {
  const file = await tx.issueAttachment.findFirst({ where: { id, organizationId: ctx.organization.id, issue: issueScope(ctx) } });
  if (!file) throw notFound("That file");
  return file;
}

export async function openAttachment(ctx: TenantContext, id: string, options: { preview?: boolean } = {}) {
  const file = await withTenant(ctx.organization.id, (tx) => findAttachment(tx, ctx, id));
  const preview = Boolean(options.preview && file.imageType);
  const key = keyOf(ctx.organization.id, id);
  return { name: file.name, size: preview ? null : file.size, type: preview ? "image/webp" : file.imageType, body: await getObject(preview ? previewOf(key) : key) };
}

export async function deleteAttachment(ctx: TenantContext, id: string) {
  requirePermission(ctx, "issue.comment");
  const organizationId = ctx.organization.id;
  await withTenant(organizationId, async (tx) => {
    const file = await findAttachment(tx, ctx, id);
    await loadIssue(tx, ctx, file.issueId);
    if (file.uploaderUserId !== ctx.user.id) requirePermission(ctx, "issue.delete");
    await tx.issueAttachment.delete({ where: { id } });
    await tx.issueHistory.create({ data: { organizationId, issueId: file.issueId, actorUserId: ctx.user.id, actorName: ctx.user.name, field: "attachment", before: file.name } });
  });
  const key = keyOf(organizationId, id);
  await deleteObjects([key, previewOf(key)]);
}
