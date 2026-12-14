# Orteyo Repair Report

Audit performed: 2026-12-14 against the existing repository and the `main` working tree. This is a living report; findings below reflect inspected code and the changes recorded in the implementation status file.

## Phase 1 — Audit and security

| File / location | Issue and impact | Change | Verification / external needs |
| --- | --- | --- | --- |
| `src/lib/crypto.ts` `getEncryptionKey`; `src/instrumentation.ts`; `render.yaml` | The deployed startup hook rejected `ORTEYO_ENCRYPTION_KEY` because it only accepted 32-byte hex. Render's `generateValue: true` generates a 256-bit base64 value, so the configured production key format was rejected and the service could not start. | Removed fallback behavior; accepts canonical 32-byte base64 (Render format) or 32-byte hex. Production startup still validates independent session and encryption secrets and fails with setup guidance. `.env.example` lists names and descriptions only. | The provided Render log confirms the root cause. TypeScript passed; unit tests report the base64 case passing. Fix is local and awaits approval before push/redeploy. |
| `src/lib/storage/adapter.ts` storage selection and S3 branch | Missing S3 configuration silently selected local storage; even `STORAGE_PROVIDER=s3` wrote ciphertext to local disk. | Now rejects incomplete S3 config and refuses local production storage unless explicitly marked persistent. S3 uploads and reads fail explicitly instead of being falsely reported as stored. Actual SDK-backed S3 support remains to implement. | Unit tests cover upload validation and token integrity. S3 credentials/SDK remain required. |
| `render.yaml` storage variables | Production Render service selects `local_encrypted` on an ephemeral service filesystem. | Pending in this phase. | Render persistent private object-storage credentials/configuration are external. |
| `src/app/api/documents/[id]/route.ts`; `src/lib/storage/adapter.ts` read query; `src/app/api/verifications/[id]/route.ts` | Session document access checked organization permission, and storage lookup filtered by organization only, rather than requiring the active project and matching verification. | Signed document tokens now include the project; reads require matching organization and verification project. Session reads require an active project. | TypeScript and unit tests passed. Database-backed cross-project authorization tests remain. |
| `src/lib/auth.ts` `getSessionContext`; project and org APIs | Context returned the organization role but not the active project role. Project membership made a project visible, while sensitive routes generally authorized using only org role. | Added effective active-project role capped by both org and project role. Organization billing/team/settings/config routes use organizationRole. Project owners/admins can manage their project; integration reads enforce permission. | Unit tests cover role-capping rules. API-level authorization tests and DB fixtures remain. |
| `src/lib/providers/verification.ts`; public verification routes | Development mock provider functions could return PASSED/VERIFIED when a production environment was misconfigured to allow mocks. Several real provider modes return NOT_CONFIGURED. | Mock provider success is now disabled whenever `NODE_ENV=production`, independent of the mock flag. | Unit regression test passes. Real provider adapters and credentials remain outstanding. |
| `prisma/schema.prisma`; migrations `20261214010000_projects`, `20261214020000_require_project_ownership` | Latest migration makes core identity/verification/usage records project-owned and adds composite project/org foreign keys. It has not been applied to a live database in this environment. | Previously implemented and pushed in commit `6ccf86e`; keep migration history intact. | Prisma validation can be run locally; migration application needs reachable PostgreSQL. |

## Phase 2 — Infrastructure

| File / location | Issue and impact | Change | Verification / external needs |
| --- | --- | --- | --- |
| `src/lib/services/webhooks.ts`, `render.yaml`, `package.json` | Retry times are persisted, but there is no queue consumer/worker. Webhook delivery is not guaranteed across restarts. Outbound URL SSRF checks require review. | Pending. | Redis and a worker deployment are required if BullMQ is selected. |
| `src/lib/storage/adapter.ts` | No scheduled retention cleanup service; deletion errors are not surfaced to operators. | Pending. | Requires durable scheduled job runner and storage credentials. |
| `src/app/api/auth/*`, `src/lib/auth.ts`, `src/lib/services/email.ts`, auth pages | Signup/reset/email flows previously created tokens without sending email; password reset could race token use. | Added a Resend REST adapter with timeouts and idempotency keys, verification/reset links and a verification page. Signup/resend report undelivered email honestly. Reset response stays generic; reset token consumption is transactionally single-use and revokes sessions. | Email content escaping unit test added. Live delivery needs `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, a verified `EMAIL_FROM`, and HTTPS `NEXT_PUBLIC_APP_URL`. Rate limiting and end-to-end email tests remain. |

## Phase 3 — Verification

| File / location | Issue and impact | Change | Verification / external needs |
| --- | --- | --- | --- |
| `src/lib/providers/verification.ts`, `src/lib/services/verifications.ts`, `src/app/api/v1/verifications/individual/route.ts`, `src/app/api/v1/verifications/business/route.ts` | Current API and providers do not implement a real provider-backed session/upload/liveness lifecycle; provider credentials are absent. | Pending. | OCR, document authenticity, liveness/face, and country-specific registry provider credentials and endpoint documentation are required. |

## Phase 4 — Developer platform

| File / location | Issue and impact | Change | Verification / external needs |
| --- | --- | --- | --- |
| `src/lib/integrations/catalog.ts`, `src/app/api/integrations/*`, `src/app/dashboard/integrations/page.tsx` | Directory/API requires review: supported connector count, credential validation, disconnect/reconnect, permission checks, and provider-specific setup are not yet covered by automated tests. | Pending. | GitHub App/OAuth, Supabase, Clerk, Auth0 and Firebase credentials are needed for live connection testing. |
| `src/app/api/integrations/github/pull-request/route.ts`, `src/app/dashboard/sdks/page.tsx` | GitHub PR path exists; SDK contracts, generated files, branch safety and PR status tracking require verification. | Pending. | GitHub repository with write/PR permissions required for end-to-end testing. |

## Phase 5 — Charlotte AI and workflows

| File / location | Issue and impact | Change | Verification / external needs |
| --- | --- | --- | --- |
| `src/lib/services/charlotte-ai.ts`, `src/app/api/ai/charlotte/route.ts`, `src/app/dashboard/ai/page.tsx`, `src/app/dashboard/builder/page.tsx` | Structured workflow generation, validation, preview/confirmation and opening AI-generated drafts in the builder require audit and tests. Provider credentials are optional and not supplied. | Pending. | OpenAI, Anthropic, or Gemini credentials are needed for live model tests. |
| `src/app/api/flows/[id]/route.ts`, `src/app/dashboard/builder/page.tsx`, Prisma flow-version models | Existing builder save/publish/version/restore behavior was improved in `6ccf86e`; drag-and-drop and integration tests remain unverified. | Previously implemented and pushed. | Current 11 unit tests do not exercise browser drag/drop or a live database. |

## Phase 6 — Billing and dashboard

| File / location | Issue and impact | Change | Verification / external needs |
| --- | --- | --- | --- |
| `src/lib/services/billing.ts`, `src/app/api/billing/route.ts`, `src/app/api/webhooks/stripe/route.ts`, dashboard pages | Payment event validation, subscription lifecycle, idempotency, usage accuracy, and visible dashboard actions require audit and provider-backed tests. | Pending. | Stripe test credentials and webhook secret required for live integration tests. |

## Phase 7 — Testing and deployment

| File / location | Issue and impact | Change | Verification / external needs |
| --- | --- | --- | --- |
| `package.json`, `vitest.config.ts`, `tests/core-workflows.test.ts`, `render.yaml`, `Dockerfile`, `.env.example` | Only a small unit test suite is present. Lint command launches interactive setup because ESLint/config is absent. Production build fails with Windows `EPERM` while creating `.next/server/app/api`. Render must not deploy until production storage, jobs, providers and secrets are configured. | Added secret format, project-role, production-mock, and email-content regression checks. | 14 tests reported passing and latest typecheck passed. Prisma validate passed. Lint and build did not pass. Package registry access is blocked in the environment, so no new SDK/lint dependencies were installed. Docker, PostgreSQL, Redis, provider credentials and Render config are external to this workspace. |
| `Dockerfile:6`; `package.json`; `pnpm-lock.yaml` | Render used an unpinned Corepack pnpm release. The build log shows pnpm refused the install scripts for Prisma and esbuild; the npm fallback then failed with a separate npm internal error, hiding the primary issue. | Pinned Corepack to pnpm `10.34.10`, explicitly allowlisted only the logged Prisma/esbuild build scripts in `pnpm-workspace.yaml`, and removed the npm fallback. Added `.dockerignore` to keep local dependencies, build output, and environment files out of Docker context. | TypeScript and diff checks passed. Docker is not installed in this workspace, so a container build cannot be verified here; the registry is also unreachable locally. |

## Overall assessment

The repository is not currently ready for production deployment. Remaining blockers include lack of an actual S3 adapter, Render's ephemeral local storage setting, mock-success verification paths, missing durable webhook/retention workers, incomplete cross-project API tests, unverified production migrations, and an unsuccessful production build. Secret fallback behavior and project-scoped document lookup were addressed in this work unit. No live customer data or external credentials were accessed during this audit.
