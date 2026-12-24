# Roadmap

A phase is done when its UI, services, migrations, permissions and tests work and the production build passes.

| Phase | Scope | Depends on |
| --- | --- | --- |
| 1 Foundation | Monorepo, authentication, tenancy, roles, teams, design system, shell | – |
| 2 Core | Projects, issues, types, comments, attachments, links, history, list and board | 1, object storage |
| 3 Agile | Backlog, sprints, roadmap, Gantt, releases, agile reports | 2 (history) |
| 4 Configuration | Custom fields, workflow builder, permission schemes, query language, automation, outbox | 2 |
| 5 Collaboration | Realtime server, notifications, documents, dashboards, integrations | 2, 4 |
| 6 Business | Capacity, timesheets, budgets, OKRs, portfolio | 2, 3 |
| 7 Extended | Service desk, forms, test management, report builder, imports | 4, 5 |
| 8 AI | Assistant, generation, planning, duplicate and risk detection | 2–5 |
| 9 Commercial | Billing, entitlements, Super Admin portal, white label, SSO | 1–8 |
| 10 Hardening | Security review, load tests, accessibility audit, backup drills, deployment | all |
