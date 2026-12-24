# Working in this repository

Read `docs/PROGRESS.md` first, then `docs/ARCHITECTURE.md`.

- Business rules live in `packages/core`. Pages and actions stay thin; components never import `database`.
- Tenant data is read and written only inside `withTenant`. `systemDb` is for identity and for finding a tenant.
- A new tenant table needs `organization_id`, a row-level security policy and grants in the same migration.
- Every page calls `requireWorkspace` or `requireIdentity` itself, and checks its permission.
- A new permission goes in `packages/permissions` together with the code that enforces it.
- Follow `docs/DESIGN-SYSTEM.md`: build pages from `components/page.tsx` and issue marks from `features/issues/marks.tsx`. No control may be shown before it works.
- Images use `next/image`. Files stay under 300 lines. No `any`.
- Never commit to `main`. Before finishing run typecheck, lint, test, build and test:e2e, then update PROGRESS.md.
