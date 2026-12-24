# API

Base path `/api/v1`. JSON only. Authenticate with `Authorization: Bearer erv_…`, using a personal access token from
**Your account → Access tokens**. Cookies are never accepted. A token acts as its owner in one workspace.

| Method and path | Scope | Permission | Result |
| --- | --- | --- | --- |
| `GET /me` | read | – | Token owner, workspace, role, permissions |
| `GET /members?q=&cursor=` | read | `members.view` | 50 members per page, `nextCursor` |
| `GET /teams` | read | `teams.view` | Up to 500 teams |
| `POST /teams` `{ name, description }` | write | `teams.manage` | `201` with the new ID |

Success: `{ "data": …, "nextCursor"?: string | null }`.
Failure: `{ "error": { "code", "message", "field"? } }`.

| Status | Code | Meaning |
| --- | --- | --- |
| 401 | `UNAUTHENTICATED` | Token missing, invalid, expired, or its owner left the workspace |
| 403 | `FORBIDDEN` | Missing permission, read-only token, or two-factor required |
| 404 | `NOT_FOUND` | No such record in this workspace, including records of other workspaces |
| 409 | `CONFLICT` | Name taken, or the change would break a rule |
| 422 | `INVALID` | Input rejected; `field` names the first problem |
| 429 | `RATE_LIMITED` | More than 300 requests a minute for one token |

## Rules for new endpoints
Wrap handlers in `api(scope, handler)` from `apps/web/lib/api.ts`, parse input with a schema from
`packages/validation`, and call a `packages/core` service. Lists use cursors. Breaking changes need `/api/v2`.
Issue endpoints and an OpenAPI document are planned; the web app uses internal routes that are not public.

## Other routes
`GET /api/health` is public readiness. `/api/internal/*` serves the web app with cookies and may change at any time.
