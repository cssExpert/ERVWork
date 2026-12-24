import { CircleUserRound, FolderKanban, History, House, Settings2, ShieldCheck, SlidersHorizontal, UserCog, Users, UsersRound, type LucideIcon } from "lucide-react";
import type { Permission } from "@ervwork/permissions";

export type Area = "work" | "people" | "settings";
export interface NavItem { label: string; path: string; icon: LucideIcon; needs?: Permission; area: Area }

export const AREAS: { key: Area; label: string; icon: LucideIcon }[] = [
  { key: "work", label: "Work", icon: FolderKanban },
  { key: "people", label: "People", icon: UsersRound },
  { key: "settings", label: "Settings", icon: Settings2 },
];

/** Only what exists. A module is added here when it works. */
export const NAVIGATION: NavItem[] = [
  { label: "Home", path: "dashboard", icon: House, area: "work" },
  { label: "My work", path: "my-work", icon: CircleUserRound, needs: "project.view", area: "work" },
  { label: "All projects", path: "projects", icon: FolderKanban, needs: "project.view", area: "work" },
  { label: "Teams", path: "teams", icon: UsersRound, needs: "teams.view", area: "people" },
  { label: "Members", path: "settings/members", icon: Users, needs: "members.view", area: "people" },
  { label: "Roles", path: "settings/roles", icon: UserCog, needs: "members.view", area: "people" },
  { label: "General", path: "settings/general", icon: SlidersHorizontal, needs: "workspace.update", area: "settings" },
  { label: "Security", path: "settings/security", icon: ShieldCheck, needs: "workspace.security", area: "settings" },
  { label: "Audit log", path: "settings/audit-log", icon: History, needs: "audit.view", area: "settings" },
];

export const visibleNavigation = (permissions: readonly string[]) => NAVIGATION.filter((item) => !item.needs || permissions.includes(item.needs));

/** The area a path belongs to. Projects and issues are work. */
export function areaOf(pathname: string, slug: string): Area {
  const path = pathname.slice(slug.length + 2);
  return NAVIGATION.find((item) => path === item.path || path.startsWith(`${item.path}/`))?.area ?? "work";
}
