import "server-only";
import { notFound } from "next/navigation";
import { AppError, getProject, type TenantContext } from "@ervwork/core";
import type { IssueAccess } from "@/features/issues/issue-panel";
import { requireWorkspace } from "./session";

/** A missing record and one the reader may not see look the same: 404. */
export async function orNotFound<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
}

export const issueAccess = ({ permissions: p }: TenantContext): IssueAccess => ({ edit: p.has("issue.edit"), comment: p.has("issue.comment"), create: p.has("issue.create"), remove: p.has("issue.delete") });

export async function requireProject(slug: string, key: string) {
  const ctx = await requireWorkspace(slug);
  if (!ctx.permissions.has("project.view")) notFound();
  return { ctx, project: await orNotFound(getProject(ctx, { key })) };
}
