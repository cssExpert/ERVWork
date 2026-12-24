import type { Permission } from "@ervwork/permissions";

/** What the browser needs to draw the shell. Permissions here only decide what to show. */
export interface ShellData {
  workspace: { name: string; slug: string };
  workspaces: { name: string; slug: string; role: string }[];
  user: { name: string; email: string };
  permissions: Permission[];
  projects: { id: string; key: string; name: string }[];
}
