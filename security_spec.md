# DukaanOS AI — Security Specification

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every document inside `/shops/{shopId}` and its subcollections (`products`, `sales`, `sales/{saleId}/items`, `expenses`, `aiLogs`) MUST belong to a valid `/shops/{shopId}` whose `ownerId == request.auth.uid`.
2. **PII Isolation**: `/users/{userId}` contains `email` and `displayName` and is strictly readable/writable only by `request.auth.uid == userId`.
3. **Immutable Ownership & Timestamps**: `ownerId`, `shopId`, `saleId`, and `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on update.
4. **Verified Identity**: Write operations require `request.auth != null && request.auth.token.email_verified == true`.
5. **Terminal Sale Locking**: Once a sale reaches `status == 'voided'`, no further updates are permitted.
6. **Financial Sanity**: Prices, quantities, totals, discounts, and expenses must be numeric and bounded (`>= 0`, positive for expenses, valid tax rate `0..30`).
7. **ID Poisoning Guard**: All single-document path IDs must match `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
8. **Strict Key Allowlists**: Every `create` uses `hasAll` + `hasOnly` and every `update` action branch uses `affectedKeys().hasOnly(...)` wrapped by `isValid[Entity]()`.

## 2. The "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-Tenant Read**: User A reads `/shops/{shopB}/products/{p1}` -> DENIED.
2. **Cross-Tenant List**: User A lists `/shops` without `where('ownerId', '==', userA.uid)` -> DENIED.
3. **Owner Spoofing**: User A creates `/shops/{s1}` with `ownerId: userB.uid` -> DENIED.
4. **Shadow Field Injection**: User A creates `/shops/{s1}/products/{p1}` with extra field `isAdmin: true` -> DENIED.
5. **Unverified Email Write**: User with `email_verified: false` creates a shop -> DENIED.
6. **ID Poisoning**: Creating product with 200-char ID or invalid characters `bad$id!` -> DENIED.
7. **Client Timestamp Forgery**: Creating a sale with `createdAt` set to a past client timestamp -> DENIED.
8. **Immutable Field Tampering**: Updating a product's `ownerId` or `shopId` -> DENIED.
9. **Terminal State Mutation**: Updating a sale whose existing `status == 'voided'` -> DENIED.
10. **Negative Price/Stock Poisoning**: Creating product with `sellingPrice: -500` or `stockQty: -1` -> DENIED.
11. **Zero/Negative Expense**: Recording an expense with `amount: 0` or `amount: -100` -> DENIED.
12. **PII Leak**: User A reads `/users/{userB}` -> DENIED.
