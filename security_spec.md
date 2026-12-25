# Security Specification — SIM Kurikulum SDIQu Al-Bahjah Cirebon

## 1. Data Invariants & RBAC Laws
1. **Default-Deny Baseline**: Every path in Firestore defaults to `allow read, write: if false;`. Zero public read or write access.
2. **Verified Identity Law**: Every read/write requires `request.auth != null && request.auth.token.email_verified == true` (covering both Email/Password verified accounts and Google Sign-In accounts).
3. **Database-Backed Role Lookup (Spark Plan Compatible)**: User roles (`Administrator`, `Kepala Sekolah`, `Waka Kurikulum`, `Guru`) are resolved via `get(/databases/$(database)/documents/users/$(request.auth.uid)).data` where `isActive == true`. The first `Administrator` is provisioned manually via Firebase Console on `/users/{uid}` (no hardcoded email, no `admin_bootstrap`, no self-claim).
4. **No Self-Assigned Privileges or Self-Activation**: A newly authenticated user (via Email/Password or Google Sign-In) registering their own `/users/{uid}` profile may only initialize `role == 'Guru'`, `isActive == false`, `teacherId == uid`, and empty `assignedClasses`. Active non-admin users cannot modify `role`, `isActive`, `teacherId`, or `assignedClasses` on their own profile (only `displayName`, `emailVerifiedStatus`, `authProvider`, and `updatedAt`).
5. **PII Isolation**: User emails and phone numbers live strictly in `users/{userId}/private/{docId}` readable/writable only by `isOwner(userId)` or `isAdmin()`.
6. **4-Role Authority & Teacher Ownership Law**:
   - `Administrator`: Full access to user accounts, system configuration (`academic_years`, `curriculum_meta`), master data, operational modules, and deletions.
   - `Kepala Sekolah`: Read access to all curriculum data & reports, full supervision/monitoring (`monitoring_records`), and verification/revision approval on `daily_journals` and `learning_documents`. Blocked from modifying `users` roles or deleting records.
   - `Waka Kurikulum`: Manages curriculum master data (`teachers`, `students`, `classes`, `subjects`, `academic_years`), schedules (`schedules`), curriculum programs (`curriculum_programs`), monitoring (`monitoring_records`), grade 6 administration, reports (`reports`), and verifies `daily_journals` and `learning_documents`. Blocked from modifying `users` roles/accounts.
   - `Guru`: Scoped read/write access on `daily_journals`, `attendance_sessions`, `attendance_records`, `assessments`, `grades`, `learning_documents`, `learning_modules`, and homeroom Grade 6 records (`grade6_*`, `us_results`, `tka_results`, `graduate_records`, `diploma_records`) strictly matching `ownerUid == request.auth.uid` or `waliKelasUid == request.auth.uid`. Blocked from reading/editing other teachers' records, creating `/teachers` documents, or mutating locked/verified items (`Terverifikasi`, `Disetujui`, `Final`, `Terkunci` grades, or `attendance_records` under a `'Terkunci'` session). Guru can lock an open own attendance session (`Terbuka -> Terkunci`) but only Administrator or Waka Kurikulum can unlock (`Terkunci -> Terbuka`).
7. **Student Identity & Grade Protection**: `students`, `grades`, `grade6_students`, `us_results`, `tka_results`, `graduate_records`, and `diploma_records` are strictly protected; `Guru` can only list/get records where `waliKelasUid == request.auth.uid` or `ownerUid == request.auth.uid` — never unrestricted school-wide lists.
8. **Temporal, Size & Key Integrity**: Every create validates `createdAt == request.time && updatedAt == request.time`, strict key allowlists (`hasAll` + `hasOnly`), bounded strings and arrays (`changeHistory.size() <= 25`, `assignedClasses.size() <= 12`), ID regex (`^[a-zA-Z0-9_\\-]+$`), and immutable ownership/creation fields on update.

## 2. Adversarial Scenarios Verified in `firestore.rules.test.ts`
1. Unauthenticated read/write across protected collections (`students`, `daily_journals`, `grades`, `reports`, `users`) -> `PERMISSION_DENIED`.
2. Unverified email user (`email_verified: false`) reading/writing operational collections -> `PERMISSION_DENIED`.
3. Self-privilege escalation / self-activation on registration (`role: "Administrator"`, `isActive: true`) -> `PERMISSION_DENIED`.
4. Profile role / class assignment tampering by active `Guru`, `Kepala Sekolah`, or `Waka Kurikulum` -> `PERMISSION_DENIED`.
5. Inactive account (`isActive: false`) attempting any read/write on operational collections -> `PERMISSION_DENIED`.
6. PII snooping: `Guru` or `Waka Kurikulum` reading `/users/{otherUid}/private/info` -> `PERMISSION_DENIED`.
7. Cross-teacher read/write/unfiltered list scraping on `daily_journals`, `attendance_records`, `grades`, `learning_documents`, and `students` -> `PERMISSION_DENIED`.
8. Workflow lock bypass: `Guru` self-verifying a journal, editing a `Terverifikasi` journal, editing an `attendance_record` in a `Terkunci` session, unlocking a `Terkunci` attendance session, or editing a `Terkunci` grade -> `PERMISSION_DENIED` (while `Admin/Waka` unlock and correction succeeds).
9. Shadow field injection (`extraField`), invalid score range (`> 100`), oversized array (`changeHistory`), invalid ID poisoning, and client timestamp spoofing -> `PERMISSION_DENIED`.
