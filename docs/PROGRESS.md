# Progress

Last updated: 2026-12-24

## Phase 1: Foundation (built on `feat/phase-1-foundation`, not merged)

| Area | State |
| --- | --- |
| Monorepo, strict TypeScript, linting, Docker Compose | Working |
| Database, migration, row-level security | Working |
| Registration, email confirmation, sign-in, password reset and change | Working |
| Two-factor with recovery codes, sessions, security events | Working |
| Workspaces: create, switch, rename, accent colour, security policy, delete | Working |
| Invitations, members, 14 standard roles, custom roles | Working |
| Teams, audit log, access tokens, API v1 (four endpoints) | Working |
| Shell: sidebar, command palette, quick create, themes, responsive | Working |
| Google, Microsoft and GitHub sign-in | Written. Account-linking rules are tested; the real provider round trip is **not**, because it needs credentials |

### Not built, though the brief lists it under foundation topics
- Workspace logo (needs object storage, Phase 2) and custom domains, billing, entitlements, usage limits (Phase 9)
- Enterprise SSO: no code yet (Phase 9)
- Account deletion and data export (before public launch)
- Linking or unlinking providers from account settings
- Public landing page: deferred by the owner until the product is further along. `/` redirects to sign-in

### Known limitations
- Without a trusted proxy (`TRUST_PROXY=false`) all visitors share one address bucket for rate limits.
- An email is lost if Redis fails between a commit and queueing it. The person can request it again.
- `pg` prints a deprecation warning for queries Prisma issues in parallel in one transaction. It must be resolved before pg 9.
- No load testing or independent security review has been done.

## Launch blockers
Production domain and HTTPS, transactional email provider, landing page with SEO, privacy policy and terms,
backups, error monitoring, account deletion, Phase 10 review.

## Phase 2: Core (in progress)

| Area | State |
| --- | --- |
| Projects: templates, private projects and their members, lead, archive | Working |
| Issues: six types, hierarchy, safe numbering, labels, points, start and due dates, soft delete with undo | Working |
| Board: drag with mouse, touch and keyboard, rollback, work limits, filters | Working |
| List: sort, filter, choose columns, change many at once | Working |
| Timeline: epics with their work, three scales. Dates are changed in the issue, not by dragging bars | Working |
| Issue panel and page: comments, history, links, child issues | Working |
| New frame, theme and shared controls (select, checkbox, date, colour) | Working |
| Attachments, workspace logo | **Not built** |
| Rich text descriptions, mentions, custom issue types | **Not built** |
| Public API for projects and issues | **Not built** |

Other people's changes reach an open board by polling every 15 seconds until live events arrive in Phase 5.

## Next
Finish attachments, then Phase 3: backlog and sprints.
