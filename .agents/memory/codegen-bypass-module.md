---
name: Codegen-bypass modules
description: When/how to add a self-contained feature to student-analytics without regenerating the shared API contract.
---

# Adding a feature without touching the shared API contract

In the student-analytics app, the OpenAPI spec (`lib/api-spec/openapi.yaml`) +
Orval codegen produce `@workspace/api-zod` and `@workspace/api-client-react`,
which **every** existing feature imports. Editing the spec + regenerating
touches files all features depend on → real regression risk.

**Rule:** when the task is explicitly "additive only / do not break existing
features / minimize regression risk", or the feature doesn't fit JSON/Zod
codegen (file upload, binary download, streaming), build it as a self-contained
vertical slice OUTSIDE the shared contract instead of editing the spec.

**How to apply:**
- Backend: a standalone Express router registered in `routes/index.ts` (add to
  the `ownStudentParam` loop so cross-student access is rejected like every
  other student-scoped route). Put ALL DB access behind a single data-access
  module (`lib/<feature>.ts`) so the new table stays encapsulated.
- Frontend: plain `fetch` (with `credentials: "include"`) + react-query, NOT
  generated hooks. This mirrors the existing `auth-context` precedent. Build
  file/API URLs with the `import.meta.env.BASE_URL` prefix (`${BASE_URL}api/...`).
- DB: add the table to `lib/db/src/schema/index.ts` AND apply DDL via raw SQL
  (`executeSql`) — `drizzle-kit push` needs a TTY and fails non-interactively.

**Why:** keeps the blast radius to new files + a few additive registration
lines; the shared generated client/schemas are never regenerated, so no existing
feature can break from the change.

**Reference implementation:** the Assignments module (`assignment_uploads`
table, `lib/assignment-uploads.ts`, `routes/assignment-uploads.ts`,
`pages/assignments.tsx`). For large blobs stored in a text column, use an
explicit metadata column projection in list/create queries so the blob is only
read on explicit download.
