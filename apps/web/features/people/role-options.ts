import type { SelectOption } from "@ervwork/ui/components/select";

export interface RoleOption { value: string; label: string }

/** Custom roles first, under their own heading, when the workspace has any. */
export function roleOptions(roles: RoleOption[]): SelectOption[] {
  const custom = roles.filter((r) => r.value.startsWith("custom:"));
  const standard = roles.filter((r) => r.value.startsWith("system:"));
  return custom.length ? [...custom.map((r) => ({ ...r, group: "Custom" })), ...standard.map((r) => ({ ...r, group: "Standard" }))] : standard;
}
