# Lampstand Security Specification (Phase 1)

## 1. Data Invariants
1. **Strict Private Isolation**: All `/users/{uid}` profiles (including email PII) and subcollections (`highlights`, `planProgress`, `prayers`, `groupMemberships`) are readable and writable strictly by `request.auth.uid == uid` with `email_verified == true` for writes.
2. **Master Gate for Groups**: Membership in `/groups/{groupId}/members/{uid}` is the single source of truth for reading `/groups/{groupId}` and reading/writing `/groups/{groupId}/sharedPrayers/{prayerId}`. Removing a member synchronously revokes all group access.
3. **No Self-Assigned Leadership**: Joining an existing group via `/groups/{groupId}/members/{uid}` restricts `role` to `'member'`. Setting `role: 'leader'` is permitted only atomically when `getAfter(/groups/{groupId}).data.createdBy == request.auth.uid`.
4. **No Blanket Scraping**: `list` is explicitly `false` on `/users`, `/groups`, and `/groupInvites`. Every allowed `list` rule validates `resource.data` against `request.auth.uid` or `groupId`.
5. **Temporal & Immutable Integrity**: `createdAt`, `startedAt`, and `joinedAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on update.
6. **Terminal State Locking**: `PlanProgress` with `status == 'completed'` and `Prayer` / `SharedPrayer` with `status == 'archived'` block subsequent updates.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **PII Snooping**: User B calls `get` on `/users/{userA}` -> DENIED (owner-only).
2. **User Scraping**: User A calls `list` on `/users` -> DENIED (`allow list: if false`).
3. **Shadow Field Injection**: User A creates a `Prayer` with an extra `isAdmin: true` field -> DENIED (`keys().hasOnly(...)`).
4. **Identity Spoofing**: User A creates `/users/{userA}/prayers/p1` with `ownerId: userB` -> DENIED (`ownerId == request.auth.uid`).
5. **Unverified Write**: User with `email_verified: false` attempts to create a `Highlight` -> DENIED (`isVerifiedUser()`).
6. **ID Poisoning**: User A writes to `/users/{userA}/highlights/` with a 200-char ID containing `$` -> DENIED (`isValidId()`).
7. **Timestamp Forgery**: User A creates a `Prayer` with backdated `createdAt` (`!= request.time`) -> DENIED (`createdAt == request.time`).
8. **Value Poisoning on Update**: User A updates a `Highlight` `color` to `"neon-rainbow"` or a 1MB string -> DENIED (`isValidHighlight()`).
9. **Terminal State Bypass**: User A updates an `archived` `Prayer` or `completed` `PlanProgress` -> DENIED (`existing().status != 'archived' / 'completed'`).
10. **Group Privilege Escalation**: User B joins User A's group with `role: 'leader'` -> DENIED (`role == 'member'` required when not creator).
11. **Group Scraping**: User B calls `list` on `/groups` or `/groupInvites` -> DENIED (`allow list: if false`).
12. **Orphaned Group Membership**: User A creates `/users/{userA}/groupMemberships/{g1}` without atomically creating `/groups/{g1}/members/{userA}` -> DENIED (`existsAfter(...)`).
