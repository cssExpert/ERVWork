# Permissions

The source of truth is `packages/permissions/src/index.ts`. Update this table when it changes.

| Permission | Standard roles that have it |
| --- | --- |
| `workspace.update` Edit workspace name, address and accent colour | Organization Owner, Organization Admin |
| `workspace.security` Change the workspace security policy | Organization Owner, Organization Admin |
| `workspace.delete` Delete the workspace | Organization Owner |
| `audit.view` Read the audit log | Organization Owner, Organization Admin |
| `members.view` See members and their roles | Organization Owner, Organization Admin, Project Administrator, Project Manager, Scrum Master, Team Lead, Developer, QA Engineer, Designer, Business Analyst, Stakeholder, Viewer |
| `members.invite` Invite people and withdraw invitations | Organization Owner, Organization Admin, Project Administrator, Project Manager |
| `members.manage` Change roles and remove members | Organization Owner, Organization Admin |
| `roles.manage` Create, edit and delete custom roles | Organization Owner, Organization Admin |
| `teams.view` See teams | Organization Owner, Organization Admin, Project Administrator, Project Manager, Scrum Master, Team Lead, Developer, QA Engineer, Designer, Business Analyst, Stakeholder, Viewer |
| `teams.manage` Create, edit and delete teams | Organization Owner, Organization Admin, Project Administrator, Project Manager, Scrum Master, Team Lead |
| `tokens.create` Create personal access tokens | Organization Owner, Organization Admin, Project Administrator, Project Manager, Scrum Master, Team Lead, Developer, QA Engineer, Designer, Business Analyst |

Guest and Customer have none, so they cannot see internal people or teams.

## Rules
1. Permissions are checked in `packages/core` for every operation. The interface only hides what would fail.
2. Nobody can assign, edit or remove a role that contains a permission they lack. Only owners act on owners.
3. A workspace always keeps one owner. Membership changes are serialized to guarantee it.
4. Role changes apply on the next request. Access tokens follow the owner's current role.
5. Someone without access to a workspace gets 404, not 403, so its existence is not revealed.
6. **Super Admin** is a platform privilege, not a workspace role. It arrives in Phase 9 behind a separate boundary.

## Planned scopes
Several delivery roles are identical today because the permissions that separate them belong to projects and issues.
`project.*` and `issue.*` keys and membership of private projects are in place; Phase 4 adds permission schemes and issue security.
