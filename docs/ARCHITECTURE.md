# Architecture

```mermaid
flowchart LR
  Browser --> Web[apps/web · Next.js]
  API[API clients] -->|access token| Web
  Web --> Core[packages/core · domain services]
  Core --> DB[(PostgreSQL + RLS)]
  Core --> Redis[(Redis)]
  Redis --> Worker[apps/worker · BullMQ]
  Worker --> SMTP
  Browser -. Phase 5 .-> RT[apps/realtime · Socket.IO]
  RT -. Phase 5 .-> Redis
```

## Packages
| Package | Responsibility | May import |
| --- | --- | --- |
| `config` | Environment parsing, TypeScript and ESLint presets | – |
| `permissions` | Permission catalogue, system roles, pure checks | – |
| `validation` | Zod input schemas shared by forms and server | permissions |
| `database` | Prisma schema, migrations, `withTenant` | – |
| `auth` | Password hashing, TOTP, token and encryption primitives | – |
| `core` | Domain services: the only place business rules live | all above |
| `ui` | shadcn/ui components and design tokens | – |
| `testing` | Factories, test database setup, development seed | database, auth |

`apps/realtime`, `packages/ai` and `packages/integrations` are added in the phases that give them behaviour.

## Request path
1. A page, server action or API route obtains an identity (session cookie or access token).
2. `resolveTenant` loads the membership for the slug and returns a `TenantContext`. No membership means 404.
3. The service validates input, checks the permission and runs in `withTenant`.
4. `withTenant` opens a transaction, drops to the `app_tenant` database role and sets the organization ID.
   Row-level security then hides every other organization's rows, even if a query forgets its filter.
5. The audit record is written in the same transaction as the change. Email is queued after commit.

React components never import `database`. Server actions stay thin: parse, call a service, revalidate.

## Files and formatted text
- Files are in S3-compatible storage under `organization/id`; the row in `issue_attachments` decides who may read them.
  Every download passes through `/api/internal/files/[id]`, which checks access. Storage is never public.
- A browser may choose the id of an upload, so text can show a picture before it is stored. An id in use is refused
  before anything is written.
- Text is a tree of known nodes (`packages/validation/src/rich-text.ts`), rebuilt by `cleanDoc` on every save, with a
  plain copy beside it for search and email. HTML is never stored or inserted.

## Routes (Phase 1)
| Route | Purpose | Indexable |
| --- | --- | --- |
| `/` | Redirects to a workspace; becomes the landing page before launch | no |
| `/login` `/register` `/forgot-password` `/reset-password` `/verify-email` `/two-factor` | Authentication | no |
| `/invite/[token]` | Accept an invitation | no |
| `/onboarding` | Create a workspace | no |
| `/account`, `/account/security`, `/account/tokens` | Personal settings | no |
| `/[workspaceSlug]/dashboard` | Workspace overview | no |
| `/[workspaceSlug]/teams`, `/teams/[teamId]` | Teams | no |
| `/[workspaceSlug]/settings/{general,members,roles,security,audit-log}` | Administration | no |
| `/[workspaceSlug]/projects/[projectKey]/{summary,board,list,timeline,reports,settings}` | Project views | no |
| `/[workspaceSlug]/issues/[ref]` | One issue | no |
| `/api/auth/*` `/api/v1/*` `/api/health` | Auth.js, public API, health | no |

## Risks
| Risk | Mitigation |
| --- | --- |
| Tenant leak through a missed filter | Row-level security plus cross-tenant tests |
| Auth.js v5 is still published as beta | Version pinned; only OAuth, cookie and JWT handling depend on it (ADR-004) |
| Scope: 29 modules | Vertical slices by phase; PROGRESS records what is unfinished |
| Interactive transactions hold a connection | Keep them short, no network calls inside; pool sizing in Phase 10 |
| Queue unavailable after commit | Emails are re-sendable by the user; an outbox arrives with automation in Phase 4 |
