# BHVSY ARCADE — Firestore Security Specification

## 1. Data Invariants
1. **Owner-Only Private Profiles (`/users/{userId}`)**: A user can only read, create, update, or delete `/users/{userId}` where `userId == request.auth.uid` and `request.auth.token.email_verified == true`.
2. **Zero PII Exposure**: Neither `/users/{userId}` nor `/leaderboards/{entryId}` stores email addresses, phone numbers, or street addresses.
3. **Immutable Ownership & Timestamps**: `uid` and `createdAt` can never change after creation; `createdAt == request.time` on create and `updatedAt == request.time` on create/update.
4. **Strict Deterministic Leaderboard Keys**: Document IDs in `/leaderboards/{entryId}` MUST equal `gameId + '_' + request.auth.uid`, preventing players from overwriting another player's record or spamming duplicate entries.
5. **Bounded Arrays & String Lengths**: `favorites <= 20`, `recentlyPlayed <= 20`, `achievements <= 40`, `displayName <= 60`, `photoURL <= 500`, `gameId <= 40`.
6. **Strict Schema Enforcement**: No shadow or ghost fields (`isAdmin`, `role`, `isVerified`) are allowed on create or update (`hasOnly` + `affectedKeys().hasOnly(...)`).
7. **Scoped Bounded List Queries**: `/users` denies collection listing completely; `/leaderboards` enforces `resource.data.gameId is string && resource.data.score is number && request.query.limit <= 50`.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unauthenticated Profile Read**: `GET /users/alice` with `auth = null`.
2. **Cross-User Profile Read**: `GET /users/bob` authenticated as `alice`.
3. **Unverified Email Write**: `CREATE /users/alice` with `email_verified: false`.
4. **Identity Spoofing on Create**: `CREATE /users/alice` with `{ uid: "bob", ... }` as `alice`.
5. **Shadow Field Injection**: `CREATE /users/alice` including `{ isAdmin: true, role: "superadmin" }`.
6. **Client-Spoofed Timestamp**: `CREATE /users/alice` with `{ createdAt: "2020-01-01T00:00:00Z" }` instead of `request.time`.
7. **Immutable Field Tampering**: `UPDATE /users/alice` modifying `createdAt` or `uid`.
8. **Array Resource Exhaustion**: `UPDATE /users/alice` setting `favorites` to 25 items (`> 20`).
9. **Value Poisoning on Update**: `UPDATE /users/alice` setting `xp: "999999"` (string instead of number) or `displayName` of 500 chars.
10. **Leaderboard Key Hijacking**: `CREATE /leaderboards/neon-metro-dash_bob` authenticated as `alice`.
11. **Leaderboard Negative Score Poisoning**: `CREATE /leaderboards/neon-metro-dash_alice` with `{ score: -500 }`.
12. **Unbounded Leaderboard Scraping**: `LIST /leaderboards` with `limit(1000)` (`> 50`) or `LIST /users`.
