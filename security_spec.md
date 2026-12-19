# Security Specification — Transport GZM Manager

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every path not explicitly matched is denied (`read, write: if false`).
2. **Global System Status (`/system/status`)**:
   - Contains strictly non-PII public operational state (`maintenanceEnabled`, `maintenanceTitle`, `maintenanceMessage`, `maintenanceEta`, `latestVersion`, `downloadUrl`, `updatedBy`, `updatedAt`).
   - Only `statusId == 'status'` is readable via `get`; `list` is forbidden.
   - Only verified admins (`milosz.gaik0@gmail.com` with `email_verified == true` or UID present in `/admins/{uid}`) may create or update it. Delete is forbidden.
3. **Broadcast Notifications (`/notifications/{notificationId}`)**:
   - Contains strictly non-PII public announcements.
   - Public `list` queries are strictly constrained to `resource.data.active == true` (admins may also list archived entries).
   - `get` requires a valid ID (`^[a-zA-Z0-9_\-]+$`, max 128 chars) and active state (unless admin).
   - `create`, `update`, and `delete` require verified admin identity.
   - `authorUid` and `createdAt` are immutable after creation; `updatedAt` must equal `request.time`.
   - `downloadUrl`, if present, must be empty or start with `https://` (prevents `javascript:` XSS links).
4. **Admin Records (`/admins/{adminId}`)**:
   - Client writes (`create`, `update`, `delete`) are completely disabled to prevent privilege escalation.
   - Read restricted to the owning user or an existing admin.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated write to `/system/status` (`maintenanceEnabled: true`).
2. Signed-in non-admin user write to `/system/status`.
3. Spoofed admin email with `email_verified: false` updating `/system/status`.
4. Admin writing shadow field `isSuper: true` on `/system/status`.
5. Admin injecting `javascript:alert(1)` into `downloadUrl` on `/system/status`.
6. Admin injecting client-forged timestamp into `updatedAt` (not equal to `request.time`).
7. Non-admin creating a document in `/notifications`.
8. Non-admin calling `list` on `/notifications` without `where('active', '==', true)`.
9. Admin creating a notification with `title` > 120 chars or `message` > 1000 chars.
10. Admin updating `authorUid` or `createdAt` on an existing notification.
11. Admin injecting invalid `kind: 'critical_fake'` outside `['update', 'info', 'warning', 'urgent']`.
12. Any user attempting to write their own UID into `/admins/{uid}`.

## 3. Red Team Audit Summary
- **Identity Spoofing**: Closed via `request.auth.token.email_verified == true` and `incoming().updatedBy == request.auth.uid` / `incoming().authorUid == request.auth.uid`.
- **Shadow Update Test**: Closed via `hasAll` + `hasOnly` in validation helpers and `affectedKeys().hasOnly(...)` on every update branch.
- **Value Poisoning**: Closed via mandatory `.size()` bounds on every string, enum allowlist for `kind`, and `https://` regex guard for `downloadUrl`.
- **Query Trust Test**: Closed via `allow list: if resource.data.active == true || isAdmin();`.
- **Privilege Escalation**: Closed via `allow write: if false;` on `/admins/{adminId}`.
- **XSS URL Injection**: Closed via `^https://.*$` regex validation on `downloadUrl` both in Firestore rules and client rendering.

## 4. Beta Accounts Collection (`/betaAccounts/{username}`)
- Stores game login accounts managed live by the verified admin (no email/phone/PII; password stored strictly as salted SHA-256 hex digest).
- `get` allowed by exact normalized username (`^[a-z0-9_\-]{3,32}$`) for login verification and live block checks.
- `list` strictly restricted to verified admins (`isAdmin()`) to prevent account enumeration.
- `create`, `update`, and `delete` strictly restricted to verified admins with full schema validation, immutable `username` and `createdAt`, `updatedBy == request.auth.uid`, and `request.time` timestamp enforcement.
