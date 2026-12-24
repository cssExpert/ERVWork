# Testing

| Layer | Tool | Command |
| --- | --- | --- |
| Unit: permissions, validation, crypto, TOTP | Vitest | `pnpm test` |
| Integration: services on real PostgreSQL and Redis | Vitest | `pnpm test` |
| End to end, accessibility, responsive | Playwright + axe | `pnpm test:e2e` |

- Start infrastructure first with `pnpm infra:up`. Integration tests create and migrate `TEST_DATABASE_URL` themselves
  and refuse any database whose name does not end in `_test`.
- Tests create their own organizations, so files can run in parallel without truncating tables.
- End-to-end tests run against a production build and read real emails from Mailpit.
- Every new tenant table needs a row in the isolation test. That test fails if a table with `organization_id`
  lacks forced row-level security.
