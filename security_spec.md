# Security Specification & Threat Model — PJ Medical Clinic

## 1. Data Invariants
1. **Verified Identity Gate**: Every authenticated read/write requires `request.auth != null && request.auth.token.email_verified == true`.
2. **Bootstrapped Admin Integrity**: Only `pjcarehealth@gmail.com`, `stickadmob@gmail.com` (verified emails), or UIDs explicitly listed in `/admins/{uid}` possess administrative override privileges. Regular staff cannot self-promote to `admin` or set `active: true` on their own `/staffProfiles/{uid}` creation.
3. **PII Isolation (Patients & Staff)**:
   - `/staffProfiles/{userId}` contains staff `email` and is readable only by `userId == request.auth.uid` or `isAdmin()`.
   - `/patients/{patientId}/private/{contactId}` isolates patient `phone` PII behind a Master Gate `get()` on `/patients/{patientId}` plus `isAdmin()` or creator ownership (`patient.createdByUid == request.auth.uid`).
4. **Relational Integrity**:
   - A `Visit` cannot be created unless `/patients/$(incoming().patientId)` exists.
   - A `Bill` cannot be created unless `/patients/$(incoming().patientId)` and `/visits/$(incoming().visitId)` exist.
   - A `PatientContact` cannot be created unless its parent `/patients/$(patientId)` exists and belongs to the creator or is created by an admin.
5. **Immutability & Terminal State Locking**:
   - `createdAt`, `createdByUid`, `clinicId`, `patientId`, `id` are immutable after creation.
   - `Visit` documents with `status == 'completed'` cannot be modified by non-admins.
   - `Bill` documents with `status in ['voided', 'cancelled', 'refunded']` cannot be modified by non-admins.
   - `AuditLog` documents are strictly append-only (`update` and `delete` denied for all clients).
6. **Temporal & Volumetric Integrity**:
   - `createdAt` must equal `request.time` on `create`.
   - `updatedAt` must equal `request.time` on `create` and `update`.
   - Every string enforces bounded `size()` and IDs enforce `^[a-zA-Z0-9_\-]+$` (`<= 128` chars).

---

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Unverified Email Admin Spoof**: `auth = { uid: 'attacker-1', token: { email: 'pjcarehealth@gmail.com', email_verified: false } }` attempting `create` on `/admins/attacker-1` -> **MUST FAIL (`PERMISSION_DENIED`)**.
2. **Self-Assigned Admin Role Escalation**: Non-admin user creating `/staffProfiles/{uid}` with `{ role: 'admin', active: true, modules: ['admin'] }` -> **MUST FAIL (`PERMISSION_DENIED`)**.
3. **Ghost / Shadow Field Injection**: Active staff creating `/patients/pat-1` with extra field `isVerifiedBySystem: true` -> **MUST FAIL (`PERMISSION_DENIED`)**.
4. **Path ID Poisoning**: Creating `/patients/bad$id!!with..invalid/chars` -> **MUST FAIL (`PERMISSION_DENIED`)**.
5. **Forged Client Timestamp**: Creating `/patients/pat-1` with `createdAt: '2020-01-01T00:00:00Z'` instead of `serverTimestamp()` (`request.time`) -> **MUST FAIL (`PERMISSION_DENIED`)**.
6. **Orphaned Visit Write**: Creating `/visits/vis-orphan` referencing `patientId: 'nonexistent-pat'` -> **MUST FAIL (`PERMISSION_DENIED`)**.
7. **PII Cross-Read on Staff Profile**: Non-admin staff UID `staff-a` calling `get` on `/staffProfiles/staff-b` -> **MUST FAIL (`PERMISSION_DENIED`)**.
8. **PII Cross-Read on Patient Contact**: Non-admin staff UID `staff-a` calling `get` on `/patients/pat-created-by-b/private/contact` -> **MUST FAIL (`PERMISSION_DENIED`)**.
9. **Terminal State Tampering (Completed Visit)**: Non-admin staff updating `/visits/vis-done` when `existing().status == 'completed'` back to `'with_doctor'` -> **MUST FAIL (`PERMISSION_DENIED`)**.
10. **Terminal State Tampering (Voided Bill)**: Non-admin staff updating `/bills/bill-voided` when `existing().status == 'voided'` back to `'paid'` -> **MUST FAIL (`PERMISSION_DENIED`)**.
11. **Audit Log Tampering / Deletion**: Any user (even admin) attempting `update` or `delete` on `/auditLogs/log-1` -> **MUST FAIL (`PERMISSION_DENIED`)**.
12. **Unbounded Array / Denial-of-Wallet Payload**: Creating `/patients/pat-big` with `allergies` array of 25 items or `pastHistory` string > 1000 chars -> **MUST FAIL (`PERMISSION_DENIED`)**.

---

## 3. Master Source of Truth & Relationship Mapping
- **Admins (`/admins/{adminId}` + bootstrapped verified emails)**: Master authority for clinic configuration, staff activation, invites, and terminal-state overrides.
- **Staff Profiles (`/staffProfiles/{userId}`)**: Master source of active clinic staff status (`active == true`).
- **Patients (`/patients/{patientId}`)**: Master parent entity for `/patients/{patientId}/private/{contactId}` (Master Gate) and relational parent for `/visits/{visitId}` and `/bills/{billId}`.
