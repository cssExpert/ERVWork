/** Turns an audit record into a sentence. Unknown actions fall back to their key, so nothing is hidden. */
const VERBS: Record<string, (target: string, details: Record<string, unknown>) => string> = {
  "workspace.created": (t) => `created the workspace ${t}`,
  "workspace.updated": (t) => `changed the settings of ${t}`,
  "workspace.security_changed": (_, d) => (d.requireTwoFactor ? "made two-factor authentication required" : "made two-factor authentication optional"),
  "workspace.deleted": (t) => `deleted the workspace ${t}`,
  "member.joined": () => "joined the workspace",
  "member.left": () => "left the workspace",
  "member.removed": (t) => `removed ${t}`,
  "member.role_changed": (t, d) => `changed the role of ${t} from ${d.from} to ${d.to}`,
  "invitation.sent": (t, d) => `invited ${t} as ${d.role}`,
  "invitation.withdrawn": (t) => `withdrew the invitation to ${t}`,
  "role.created": (t) => `created the role ${t}`,
  "role.updated": (t) => `edited the role ${t}`,
  "role.deleted": (t) => `deleted the role ${t}`,
  "team.created": (t) => `created the team ${t}`,
  "team.updated": (t) => `edited the team ${t}`,
  "team.deleted": (t) => `deleted the team ${t}`,
  "team.member_added": (t, d) => `added ${d.member} to ${t}`,
  "team.member_removed": (t, d) => `removed ${d.member} from ${t}`,
  "project.created": (t) => `created the project ${t}`,
  "project.updated": (t) => `changed the settings of ${t}`,
  "project.archived": (t) => `archived ${t}`,
  "project.restored": (t) => `restored ${t}`,
  "project.member_added": (t, d) => `gave ${d.member} access to ${t}`,
  "project.member_removed": (t, d) => `removed ${d.member} from ${t}`,
  "project.column_added": (t, d) => `added the column ${d.column} to ${t}`,
  "project.column_updated": (t, d) => `changed the column ${d.column} in ${t}`,
  "project.column_deleted": (t, d) => `deleted the column ${d.column} from ${t}`,
  "issue.deleted": (t) => `deleted ${t}`,
  "issue.restored": (t) => `restored ${t}`,
  "token.created": (t) => `created the access token ${t}`,
};

export function describeActivity(entry: { action: string; targetName: string; details: unknown }): string {
  const details = entry.details && typeof entry.details === "object" ? (entry.details as Record<string, unknown>) : {};
  return VERBS[entry.action]?.(entry.targetName, details) ?? `${entry.action} ${entry.targetName}`;
}
