# Database

PostgreSQL 16, Prisma 7. IDs are UUIDv7. Timestamps are `timestamptz` in UTC. Names are `snake_case` in SQL.

## Phase 1 (implemented)
```mermaid
erDiagram
  users ||--o{ accounts : "signs in with"
  users ||--o{ user_sessions : has
  users ||--o{ auth_tokens : "verifies with"
  users ||--o{ recovery_codes : has
  users ||--o{ security_events : records
  users ||--o{ organization_members : joins
  users ||--o{ access_tokens : owns
  organizations ||--o{ organization_members : has
  organizations ||--o{ roles : defines
  organizations ||--o{ teams : has
  organizations ||--o{ invitations : sends
  organizations ||--o{ audit_logs : records
  organizations ||--o{ access_tokens : scopes
  roles ||--o{ role_permissions : grants
  roles ||--o{ organization_members : assigned
  teams ||--o{ team_members : has
  organization_members ||--o{ team_members : in
```

- Tenant tables carry `organization_id` and a forced row-level security policy.
- Composite foreign keys (`organization_id`, `id`) stop a member of one organization being attached to a team
  or role of another, even by privileged code.
- `users` is global. `app_tenant` can read only profile columns, and only of people in the current organization.
- `issue_attachments` belong to an issue; `description_doc` and `body_doc` hold formatted text beside its plain copy.
- `audit_logs` is append-only for `app_tenant`.
- Organizations are soft-deleted. Memberships are removed; audit history keeps an actor snapshot.

## Target model (planned)
```mermaid
erDiagram
  ORGANIZATION ||--o{ PROJECT : owns
  PROJECT ||--o{ PROJECT_MEMBER : grants
  PROJECT ||--o{ ISSUE : contains
  ISSUE_TYPE ||--o{ ISSUE : classifies
  ISSUE ||--o{ ISSUE : "parent of"
  ISSUE ||--o{ ISSUE_RELATIONSHIP : links
  ISSUE ||--o{ ISSUE_HISTORY : records
  ISSUE ||--o{ ISSUE_COMMENT : has
  ISSUE ||--o{ ATTACHMENT : has
  ISSUE ||--o{ CUSTOM_FIELD_VALUE : has
  CUSTOM_FIELD ||--o{ CUSTOM_FIELD_VALUE : defines
  WORKFLOW ||--o{ WORKFLOW_VERSION : versions
  WORKFLOW_VERSION ||--o{ WORKFLOW_STATUS : has
  WORKFLOW_VERSION ||--o{ WORKFLOW_TRANSITION : has
  PROJECT ||--o{ SPRINT : runs
  SPRINT ||--o{ ISSUE : plans
  PROJECT ||--o{ BOARD : displays
  PROJECT ||--o{ RELEASE : ships
  ISSUE ||--o{ TIME_ENTRY : logs
  ORGANIZATION ||--o{ AUTOMATION_RULE : runs
  ORGANIZATION ||--o{ DOCUMENT : writes
  ORGANIZATION ||--o{ SUBSCRIPTION : pays
```
- Issue keys: `projects.last_number` is incremented with `UPDATE … RETURNING` in the insert transaction,
  with `unique(project_id, number)` as the backstop.
- `Epic` is an issue type, not a table. `IssueHistory` stores field, old and new value per change for metrics.

## Migrations
`pnpm db:migrate` creates one in development; `pnpm db:deploy` applies them elsewhere. The migrating database user
needs `CREATEROLE` the first time, or an administrator can create the `app_tenant` role beforehand.
