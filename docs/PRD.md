# Product requirements

## Problem and users
Delivery teams split work across an issue tracker, a wiki, a timesheet tool and spreadsheets. MissioWork puts
planning, execution, documentation and reporting on one permissioned data model, per organization.

| User | Needs |
| --- | --- |
| Organization owner / admin | Control who has access, prove what happened, manage policy and cost |
| Project and delivery managers | Plan, see risk early, report without assembling spreadsheets |
| Developers, QA, designers, analysts | Find the next piece of work and update it with little friction |
| Executives and stakeholders | See portfolio state without being given edit access |
| Customers and guests | Raise and follow requests, see nothing else |

## Principles
1. Every visible control works. A module that is not built is absent from navigation, not disabled.
2. The server decides. UI permission checks are a convenience, never the control.
3. History is data. Metrics come from recorded changes, not from current state.
4. Individual task counts are never presented as a productivity measure.
5. AI output is a labelled proposal until a person accepts it.

## Scope
Modules and their order are in [ROADMAP](ROADMAP.md). What works today is in [PROGRESS](PROGRESS.md).

## Phase 1 acceptance criteria
- A person can register, verify their email, sign in, reset a password and turn on two-factor authentication.
- A person can create several workspaces, belong to several, and switch between them.
- An admin can invite by email with an expiring link, change roles, remove members and create custom roles.
- Nobody can grant permissions they do not hold, and a workspace cannot lose its last owner.
- A member of one organization cannot read or change another's data, even with a valid record ID.
- Sessions can be listed and revoked, and revocation takes effect on the next request.
- Consequential changes appear in the audit log with actor, time and target.
- The shell works from 360 px wide, by keyboard, in light and dark themes.

## Non-functional targets
Proposed targets, to be measured in Phase 10. None is a claim about current performance.

| Measure | Target |
| --- | --- |
| Issue list page, 200k issues in the organization | p95 under 300 ms server time |
| Board load, 500 visible cards | p95 under 500 ms server time |
| Mutation acknowledgement | p95 under 250 ms |
| Accessibility | WCAG 2.2 AA |
| Recovery point / recovery time | 15 minutes / 4 hours |
