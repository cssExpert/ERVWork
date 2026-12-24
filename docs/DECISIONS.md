# Architecture decisions

**ADR-001 · Organization is the workspace.** The brief lists both. Two levels with the same members, roles and
settings would duplicate every permission rule. One `Organization` table is the tenant; the UI calls it a workspace.

**ADR-002 · Row-level security as the second lock.** Services filter by organization, and PostgreSQL enforces it.
Tenant queries run as `app_tenant`, a role without login or bypass rights. Cost: one transaction per service call.

**ADR-003 · System roles live in code, custom roles in the database.** New permissions reach system roles on
deploy without a data migration. System roles cannot be edited; admins duplicate one to customize it.

**ADR-004 · Auth.js v5 with revocable sessions.** v5 is the App Router version and is pinned to a beta. Its JWT holds
only a session ID; each request checks the `user_sessions` row, so revocation is immediate.

**ADR-005 · OAuth linking needs a verified email on both sides.** Google and GitHub assert verification. Microsoft
multi-tenant email claims can be forged, so they never link to an existing account automatically.

**ADR-006 · Access tokens belong to one user and one organization.** A token can never do more than its owner can
now: permissions are resolved on each call and narrowed by the token's read or write scope.

**ADR-007 · Version pins.** Prisma 7.10.1 (the CLI's 8.x has no matching stable client), TypeScript 6.0 and ESLint 9
(required by typescript-eslint and the Next.js config), BullMQ 5 with ioredis 5.

**ADR-008 · The schema grows with the phases.** Each migration adds only tables that shipped code uses. The target
model is in DATABASE.md.

**ADR-009 · Audit records snapshot the actor.** Name and email are copied so history survives account deletion.
