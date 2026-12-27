# Security Specification — Phase 1 (Manhaji / منهجي)

## 1. Data Invariants

1. Every `/users/{userId}` document belongs strictly to `userId == request.auth.uid`, with `request.auth.token.email_verified == true`.
2. Listing `/users` is denied globally so no user can enumerate other users' email addresses or profiles.
3. Every `/tasks/{taskId}` document must have `ownerId == request.auth.uid` and `id == taskId`, both matching `^[a-zA-Z0-9_\-]+$` (length 1–128).
4. `list` queries on `/tasks` must evaluate `resource.data.ownerId == request.auth.uid`, enforcing rule-side isolation even if the client is modified.
5. All string fields enforce exact character limits matching `firebase-blueprint.json` (`title` 1–160, `subject` 0–80, `notes` 0–600, `dueDate` empty or `YYYY-MM-DD`).
6. No extra ("shadow") keys are allowed on create (`hasAll` + `hasOnly`) or update (`affectedKeys().hasOnly(...)`).
7. `ownerId`, `id`, `uid`, `email`, and `createdAt` are immutable after creation.
8. `createdAt` and `updatedAt` must equal `request.time` (server timestamp only).
9. Task deletion defaults to soft delete (`isDeleted: true`) with undo/restore support (`isDeleted: false`); permanent delete is restricted strictly to the owner.

## 2. The Dirty Dozen Adversarial Payloads

| # | Attack Scenario | Collection | Expected Result |
|---|----------------|------------|-----------------|
| 1 | Unauthenticated user creates a task | `/tasks/t1` | PERMISSION_DENIED |
| 2 | User A creates a task with `ownerId` set to User B | `/tasks/t2` | PERMISSION_DENIED |
| 3 | User with `email_verified: false` creates a task | `/tasks/t3` | PERMISSION_DENIED |
| 4 | User injects a shadow field `isAdmin: true` on task create | `/tasks/t4` | PERMISSION_DENIED |
| 5 | User creates a task with oversized 1,000-char `title` | `/tasks/t5` | PERMISSION_DENIED |
| 6 | User supplies forged `createdAt` timestamp instead of `request.time` | `/tasks/t6` | PERMISSION_DENIED |
| 7 | User supplies malformed `taskId` containing spaces or >128 chars | `/tasks/bad id!` | PERMISSION_DENIED |
| 8 | User A tries to `get` or `update` User B's task | `/tasks/b_task` | PERMISSION_DENIED |
| 9 | User A attempts unscoped `list` on `/tasks` | `/tasks` | PERMISSION_DENIED |
| 10 | User updates `ownerId` or `createdAt` on their own task | `/tasks/t10` | PERMISSION_DENIED |
| 11 | User sets `priority` to invalid value `"critical"` or `notes` to boolean | `/tasks/t11` | PERMISSION_DENIED |
| 12 | User A attempts to `get` User B's profile or `list` `/users` | `/users/userB` | PERMISSION_DENIED |

## 3. Red Team Audit Checklist

- Default-deny catch-all rule present at top of database block.
- Validation helper called on both `create` and `update`.
- No `incoming()` or `request.resource` referenced inside `read` or `delete`.
- Evaluation order respects Auth -> Static Validation -> Relational Checks.
- Client UI renders all text via safe React bindings (no raw HTML injection).
