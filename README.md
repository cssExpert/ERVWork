# MissioWork

Multi-tenant project management platform. Phase 1 (accounts, workspaces, roles, teams) works; projects and issues
come next. See [progress](docs/PROGRESS.md) and the [roadmap](docs/ROADMAP.md).

## Run it
Needs Node 22.12 or later, pnpm 9 and Docker.

```sh
cp .env.example .env      # then fill AUTH_SECRET and ENCRYPTION_KEY: openssl rand -base64 32
pnpm install
pnpm infra:up             # PostgreSQL, Redis, Mailpit, file storage
pnpm db:deploy
pnpm db:seed              # optional sample workspace
pnpm dev                  # web on http://localhost:3100, plus the mail worker
```

Emails arrive in Mailpit at http://localhost:58025. The seed prints its sign-in details.

## Check it
```sh
pnpm typecheck && pnpm lint && pnpm test
pnpm build && pnpm test:e2e
```
End-to-end tests need `pnpm exec playwright install chromium` once.

## Documentation
[Product](docs/PRD.md) · [Architecture](docs/ARCHITECTURE.md) · [Decisions](docs/DECISIONS.md) ·
[Database](docs/DATABASE.md) · [Permissions](docs/PERMISSIONS.md) · [API](docs/API.md) · [Security](docs/SECURITY.md) ·
[Design system](docs/DESIGN-SYSTEM.md) · [Testing](docs/TESTING.md)
