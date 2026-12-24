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
| Attachments: upload, drop, paste, preview, download, delete. Pictures show inside the text, also while an issue is being created | Working |
| Formatted descriptions and comments, mentions with an email | Working |
| Reporter: shown on the issue and in the list, can be changed | Working |
| Summary: last and next seven days, status, activity with comments, priority, types, workload, epics | Working |
| Reports: overview with creation, cycle time, lead time and completion trends and a sortable table, created and finished per week, time to finish | Working |
| Workspace logo, custom issue types | **Not built** |
| Public API for projects and issues | **Not built** |

Limits of this part:
- Uploaded files are not scanned for malware, and a workspace has no storage quota yet.
- Mention emails cannot be switched off yet. In-app notifications arrive in Phase 5.
- If the browser closes while a new issue's pictures upload, its text says that they are not available.
- Reports over time read at most 20,000 issues and say so when there are more.

Other people's changes reach an open board by polling every 15 seconds until live events arrive in Phase 5.

## Next
Phase 3: backlog and sprints.
