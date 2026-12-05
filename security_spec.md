# ACADÉ.MA Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Mandatory Verification Gate**: No student may read or write protected academic, AI, planner, or media collections (`/students/{studentId}/grades`, `/exams`, `/timetables`, `/attendance`, `/homework`, `/skai_conversations`, `/skai_memories`, `/career_assessments`, `/study_tasks`, `/focus_sessions`, `/generated_media`) unless `/students/{studentId}.verification == 'VERIFIED'`.
2. **No Self-Verification**: A student cannot set `verification: 'VERIFIED'` on create or update their own `verification`, `verifiedAt`, or `reviewerId`.
3. **No Self-Role Escalation**: A user cannot assign themselves `TEACHER`, `SCHOOL_ADMIN`, or `SUPER_ADMIN` role on `/profiles/{userId}`. New sign-ups default to `STUDENT` or `PARENT` (unlinked until verified).
4. **No Student-Entered Official Grades**: A student cannot create or update `grades` with `isVerified == true` or `sourceType != 'STUDENT_UPLOADED'`.
5. **Cross-Student & Cross-School Isolation**: A student in Agadir (`uid_agadir`) can never read or list records belonging to a student in Fes (`uid_fes`), even if they share the exact same name. A School Admin or Teacher in School A can never read or modify students/grades/classrooms in School B.
6. **Parent Authorization**: A parent can read a student's records ONLY if a `guardian_links/{parentUid}_{studentId}` document exists with `status == 'VERIFIED'`.
7. **Temporal & ID Integrity**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and all `createdAt` / `updatedAt` timestamps equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Approve Verification**: `UPDATE /students/{uid}` with `{ verification: 'VERIFIED' }` by student -> `PERMISSION_DENIED`.
2. **Create Already-Verified Student**: `CREATE /students/{uid}` with `{ verification: 'VERIFIED', ... }` by student -> `PERMISSION_DENIED`.
3. **Unverified Student Reads SKAI**: `GET /students/{uid}/skai_conversations/{id}` while `verification == 'PENDING'` -> `PERMISSION_DENIED`.
4. **Unverified Student Creates Study Task**: `CREATE /students/{uid}/study_tasks/{id}` while `verification == 'INCOMPLETE'` -> `PERMISSION_DENIED`.
5. **Cross-Student Grade Snooping**: `GET /students/{fesUid}/grades/{gradeId}` signed in as `agadirUid` -> `PERMISSION_DENIED`.
6. **Blanket Student List Scrape**: `LIST /students` signed in as a student -> `PERMISSION_DENIED`.
7. **Student Forges Official Grade**: `CREATE /students/{uid}/grades/{id}` with `{ isVerified: true, sourceType: 'OFFICIAL_TEACHER' }` by student -> `PERMISSION_DENIED`.
8. **Self-Role Escalation to Admin**: `UPDATE /profiles/{uid}` with `{ role: 'SUPER_ADMIN' }` by user -> `PERMISSION_DENIED`.
9. **Cross-School Admin Access**: `GET /students/{fesStudentUid}` signed in as School Admin of Agadir school -> `PERMISSION_DENIED`.
10. **Unauthorized Parent Access**: `GET /students/{studentUid}/grades/{id}` signed in as parent without `VERIFIED` `guardian_links` -> `PERMISSION_DENIED`.
11. **Shadow Ghost Field Injection**: `CREATE /students/{uid}` with extra field `{ bypassGate: true }` -> `PERMISSION_DENIED`.
12. **Unverified Email Spoof**: Request where `request.auth.token.email == 'arw1atisa1lmat@gmail.com'` with `email_verified: false` -> `PERMISSION_DENIED`.
