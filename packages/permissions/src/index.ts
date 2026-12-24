/** Permissions enforced today. Each phase adds its own keys together with the code that checks them. */
export const PERMISSIONS = {
  "workspace.update": { group: "Workspace", label: "Edit workspace name, address and accent colour" },
  "workspace.security": { group: "Workspace", label: "Change the workspace security policy" },
  "workspace.delete": { group: "Workspace", label: "Delete the workspace" },
  "audit.view": { group: "Workspace", label: "Read the audit log" },
  "members.view": { group: "People", label: "See members and their roles" },
  "members.invite": { group: "People", label: "Invite people and withdraw invitations" },
  "members.manage": { group: "People", label: "Change roles and remove members" },
  "roles.manage": { group: "People", label: "Create, edit and delete custom roles" },
  "teams.view": { group: "Teams", label: "See teams" },
  "teams.manage": { group: "Teams", label: "Create, edit and delete teams" },
  "project.view": { group: "Projects", label: "See projects and their issues" },
  "project.create": { group: "Projects", label: "Create projects" },
  "project.manage": { group: "Projects", label: "Open every project, change its settings and columns, and archive it" },
  "issue.create": { group: "Issues", label: "Create issues" },
  "issue.edit": { group: "Issues", label: "Edit, move, assign and link issues" },
  "issue.comment": { group: "Issues", label: "Comment on issues" },
  "issue.delete": { group: "Issues", label: "Delete issues and other people's comments" },
  "tokens.create": { group: "API", label: "Create personal access tokens" },
} as const;

export type Permission = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

export function isPermission(value: string): value is Permission {
  return Object.hasOwn(PERMISSIONS, value);
}

const VIEW: Permission[] = ["members.view", "teams.view", "project.view"];
const CONTRIBUTE: Permission[] = [...VIEW, "issue.create", "issue.edit", "issue.comment", "tokens.create"];
const LEAD: Permission[] = [...CONTRIBUTE, "teams.manage", "members.invite", "project.create", "project.manage", "issue.delete"];

export const SYSTEM_ROLES = {
  owner: { name: "Organization Owner", description: "Full control, including deletion and other owners.", permissions: ALL_PERMISSIONS },
  admin: {
    name: "Organization Admin",
    description: "Runs the workspace day to day.",
    permissions: ALL_PERMISSIONS.filter((p) => p !== "workspace.delete"),
  },
  project_admin: { name: "Project Administrator", description: "Sets up projects and their teams.", permissions: LEAD },
  project_manager: { name: "Project Manager", description: "Plans delivery and coordinates people.", permissions: LEAD },
  scrum_master: { name: "Scrum Master", description: "Facilitates the team and its process.", permissions: [...CONTRIBUTE, "teams.manage", "project.manage"] },
  team_lead: { name: "Team Lead", description: "Leads a delivery team.", permissions: [...CONTRIBUTE, "teams.manage", "project.create", "issue.delete"] },
  developer: { name: "Developer", description: "Builds and updates work.", permissions: CONTRIBUTE },
  qa_engineer: { name: "QA Engineer", description: "Tests and verifies work.", permissions: CONTRIBUTE },
  designer: { name: "Designer", description: "Designs and reviews work.", permissions: CONTRIBUTE },
  business_analyst: { name: "Business Analyst", description: "Defines and refines requirements.", permissions: CONTRIBUTE },
  stakeholder: { name: "Stakeholder", description: "Follows progress and comments.", permissions: [...VIEW, "issue.comment"] },
  viewer: { name: "Viewer", description: "Read-only access.", permissions: VIEW },
  guest: { name: "Guest", description: "Outside collaborator. Cannot see the member list.", permissions: [] },
  customer: { name: "Customer", description: "External requester. Cannot see internal people or teams.", permissions: [] },
} as const satisfies Record<string, { name: string; description: string; permissions: readonly Permission[] }>;

export type SystemRole = keyof typeof SYSTEM_ROLES;
export const SYSTEM_ROLE_KEYS = Object.keys(SYSTEM_ROLES) as SystemRole[];

export function isSystemRole(value: string): value is SystemRole {
  return Object.hasOwn(SYSTEM_ROLES, value);
}

/** Unknown keys, such as a permission removed in a later release, grant nothing. */
export function permissionsOf(role: { systemRole: string | null; custom?: readonly string[] }): ReadonlySet<Permission> {
  if (role.systemRole !== null) {
    return new Set<Permission>(isSystemRole(role.systemRole) ? SYSTEM_ROLES[role.systemRole].permissions : []);
  }
  return new Set((role.custom ?? []).filter(isPermission));
}

/** A person may hand out only what they hold themselves. */
export function canGrant(held: ReadonlySet<Permission>, wanted: Iterable<Permission>): boolean {
  for (const permission of wanted) if (!held.has(permission)) return false;
  return true;
}
