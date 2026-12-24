# Security

| Threat | Control |
| --- | --- |
| Cross-tenant access | Membership lookup per request, service permission checks, row-level security, composite foreign keys |
| Privilege escalation | Members can assign only roles whose permissions they hold; only owners manage owners; last owner protected |
| Password theft | argon2id; constant-work response for unknown emails; rate limits per account and address |
| Session theft | HttpOnly, SameSite cookies; server-side revocation; password change ends other sessions |
| Second factor | TOTP with replay protection; secret encrypted with AES-256-GCM; single-use hashed recovery codes |
| Account enumeration | Registration and password reset answer identically for known and unknown emails |
| Token leak | Reset, verification, invitation and access tokens are stored as SHA-256 hashes and expire |
| OAuth takeover | Links by email only when both sides are verified (ADR-005) |
| XSS | React escaping, nonce-based Content Security Policy, no raw HTML rendering |
| Harmful uploads | Type judged by contents; only pictures open in the page, all else downloads; sandboxed responses; 25 MB limit |
| CSRF | Server actions check origin; API v1 accepts bearer tokens only, never cookies |
| SQL injection | Prisma and parameterized SQL only |
| Open redirect | Return paths must be same-site relative paths |

## Responsibilities outside the application
TLS termination, disk encryption, database backups and secret storage belong to the deployment. `TRUST_PROXY` must
be true only when the proxy overwrites `X-Forwarded-For`; otherwise callers could forge the rate-limit address.

## Known gaps
File scanning, signed file URLs, data export, retention, account deletion and SSO are scheduled in the roadmap.
An independent security review has not been done.
