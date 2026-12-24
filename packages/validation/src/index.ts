import { z } from "zod";
import { ALL_PERMISSIONS, SYSTEM_ROLE_KEYS, type Permission, type SystemRole } from "@ervwork/permissions";

/** First path segments the application uses itself. */
export const RESERVED_SLUGS = new Set([
  "account", "admin", "api", "app", "assets", "auth", "billing", "blog", "docs", "favicon", "forgot-password", "health",
  "help", "icon", "invite", "legal", "login", "logout", "onboarding", "opengraph-image", "pricing", "privacy", "public",
  "register", "reset-password", "robots", "two-factor", "settings", "signup", "sitemap", "static", "status", "support", "terms",
  "verify-email", "www",
]);

export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address"));
export const passwordSchema = z.string().min(12, "Use at least 12 characters").max(128, "Use at most 128 characters");
const personName = z.string().trim().min(1, "Enter your name").max(80, "Use at most 80 characters");
const label = (what: string, max: number) =>
  z.string().trim().min(1, `Enter ${what}`).max(max, `Use at most ${max} characters`);
const secret = z.string().min(20).max(200);

export const slugSchema = z
  .string().trim().toLowerCase()
  .min(3, "Use at least 3 characters").max(40, "Use at most 40 characters")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use letters, numbers and single hyphens")
  .refine((v) => !RESERVED_SLUGS.has(v), "That address is reserved");

export function suggestSlug(name: string): string {
  return name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").slice(0, 40).replace(/^-+|-+$/g, "");
}

export function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return value.length > 0;
  } catch {
    return false;
  }
}

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password").max(128),
});
export const registerSchema = z.object({
  name: personName, email: emailSchema, password: passwordSchema, invite: secret.optional(),
});
export const forgotPasswordSchema = z.object({ email: emailSchema });
export const resetPasswordSchema = z.object({ token: secret, password: passwordSchema });
export const tokenSchema = z.object({ token: secret });

export const profileSchema = z.object({ name: personName, timeZone: z.string().refine(isTimeZone, "Choose a time zone") });
export const changePasswordSchema = z.object({ current: z.string().min(1, "Enter your current password").max(128), next: passwordSchema });
export const totpCodeSchema = z.object({ code: z.string().trim().min(6, "Enter the code").max(20) });

/** `system:<key>` or `custom:<uuid>`, so a role fits in one form field. */
export const roleRefSchema = z.string().transform((value, ctx): RoleRef => {
  const [kind, id = ""] = value.split(":");
  const system = SYSTEM_ROLE_KEYS.find((k) => k === id);
  if (kind === "system" && system) return { kind: "system", key: system };
  if (kind === "custom" && z.uuid().safeParse(id).success) return { kind: "custom", id };
  ctx.addIssue({ code: "custom", message: "Choose a role" });
  return z.NEVER;
});
export type RoleRef = { kind: "system"; key: SystemRole } | { kind: "custom"; id: string };

export const createWorkspaceSchema = z.object({ name: label("a workspace name", 60), slug: slugSchema });
export const updateWorkspaceSchema = createWorkspaceSchema.extend({
  accentColor: z.union([z.literal(""), z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour such as #0F766E")]),
});
export const deleteWorkspaceSchema = z.object({ confirm: z.string().trim() });
export const securityPolicySchema = z.object({ requireTwoFactor: z.boolean() });

export const inviteSchema = z.object({ email: emailSchema, role: roleRefSchema });
export const idSchema = z.object({ id: z.uuid() });
export const changeRoleSchema = z.object({ id: z.uuid(), role: roleRefSchema });

export const roleSchema = z.object({
  id: z.uuid().optional(),
  name: label("a role name", 50),
  description: z.string().trim().max(200, "Use at most 200 characters"),
  permissions: z.array(z.enum(ALL_PERMISSIONS as [Permission, ...Permission[]])).max(ALL_PERMISSIONS.length),
});
export const teamSchema = z.object({
  id: z.uuid().optional(),
  name: label("a team name", 60),
  description: z.string().trim().max(300, "Use at most 300 characters"),
});
export const teamMemberSchema = z.object({ teamId: z.uuid(), memberId: z.uuid() });

export const TOKEN_LIFETIMES = ["30", "90", "365"] as const;
export const accessTokenSchema = z.object({
  organizationId: z.uuid("Choose a workspace"),
  name: label("a token name", 60),
  scope: z.enum(["READ", "WRITE"]),
  days: z.enum(TOKEN_LIFETIMES),
});

export const pageSchema = z.object({
  cursor: z.uuid().optional().catch(undefined),
  q: z.string().trim().max(100).optional().catch(undefined),
});

/** Only same-site paths survive, so a crafted link cannot send someone elsewhere after sign-in. */
export function safeReturnPath(value: unknown): string | undefined {
  if (typeof value !== "string" || !/^\/(?![/\\])/.test(value) || /[\u0000-\u001f\\]/.test(value)) return undefined;
  return value;
}
export * from "./issues";
export * from "./rich-text";
