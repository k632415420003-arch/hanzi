# Security Specification — HANZI LAB

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`characters`, `writingHistory`) belongs strictly to the authenticated, email-verified user whose `request.auth.uid == userId`.
2. A `HanziCharacter` or `WritingAttempt` cannot be created unless the parent `/users/{userId}` workspace document already exists (`exists(...)`), preventing orphaned subcollection records.
3. No document stores PII (`email`, `phone`, `address`) in Firestore; `UserWorkspace` stores only `userId`, `reviewSessionCount`, `showPinyinDefault`, and server timestamps.
4. `reviewSessionCount` is monotonically non-decreasing (`incoming().reviewSessionCount == existing().reviewSessionCount + 1` during session increment action) so the 20-session spacing rule cannot be bypassed or reset.
5. `userId` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must strictly equal `request.time`.
6. Every document ID (`userId`, `characterId`, `attemptId`) must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` characters.
7. Every string and array field enforces explicit type and maximum size bounds; `examples` is bounded to `<= 3` items and validated element-by-element.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read/write**: `request.auth == null` reading `/users/alice/characters/u6211`.
2. **Unverified email write**: `request.auth.uid == 'alice'` with `request.auth.token.email_verified == false` creating a character.
3. **Cross-user access (Identity Spoofing on path)**: `alice` reading or writing `/users/bob/characters/u6211`.
4. **Payload UID Spoofing**: `alice` creating `/users/alice/characters/u6211` with `userId: "bob"`.
5. **Blanket collection list scraping**: `alice` listing `/users` or `/users/bob/characters`.
6. **Shadow / Ghost Field Injection**: `alice` creating `/users/alice/characters/u6211` with an extra key `{ ..., isAdmin: true }`.
7. **ID Poisoning**: `alice` creating `/users/alice/characters/../../bad!id` or a 500-char document ID.
8. **Type / Boundary Poisoning (DoW)**: `alice` updating `mnemonic` to a 5,000-character string or `examples` to a 50-item array.
9. **Client Timestamp Forgery**: `alice` creating a character with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
10. **Immutable Field Mutation**: `alice` updating `createdAt` or `userId` or `character` on an existing `HanziCharacter`.
11. **Session Counter Reset / Manipulation**: `alice` updating `/users/alice` to reset `reviewSessionCount` from `25` back to `0`.
12. **Orphaned Subcollection Write**: `alice` creating `/users/alice/characters/u6211` before `/users/alice` exists.
