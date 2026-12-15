# BursaTrack Firestore Security Specification

## 1. Data Invariants
- Every document under `/users/{userId}/...` belongs strictly to `userId` and must satisfy `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
- `ownerId` inside every document must equal `request.auth.uid` on create and remain immutable on update.
- All document IDs (`settingId`, `holdingId`, `transactionId`, `dcaItemId`, `watchlistId`, `targetId`, `announcementId`, `marketId`) must match `^[a-zA-Z0-9_\-]+$` and stay within 1–128 characters.
- `transactions` and `announcements` are append-only audit records (`update` is strictly forbidden).
- All `createdAt` / `updatedAt` timestamps must equal `request.time`.
- All strings have explicit `.size()` bounds and numeric fields have realistic range bounds.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/users/u1/holdings/h1`.
2. Unverified email token (`email_verified: false`) attempting write on `/users/u1/holdings/h1`.
3. Cross-user read/write (`uid: u2` accessing `/users/u1/holdings/h1`).
4. Cross-user list query (`uid: u2` listing `/users/u1/transactions`).
5. Identity spoofing (`uid: u1` creating holding with `ownerId: "u2"`).
6. Shadow / ghost field injection (`isAdmin: true` on `UserSettings` create).
7. Oversized ID injection (1,500-char `holdingId`).
8. Oversized string injection (500-char `name` on `Holding`).
9. Invalid enum value (`category: "Crypto"` on `Holding`).
10. Negative or zero unit/price injection (`units: -100` or `price: 0` on `Transaction`).
11. Timestamp forgery (`createdAt` set to past client Date instead of `request.time`).
12. Ledger tampering (`update` attempted on `/users/u1/transactions/tx1`).
