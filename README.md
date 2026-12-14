# Orteyo — Identity & Business Verification Infrastructure

Orteyo is a full-stack identity (KYC) and business (KYB) verification infrastructure platform built with Next.js, TypeScript, Tailwind CSS, Prisma, and an integrated Model Context Protocol (MCP) server.

## Core Capabilities

- **Public Marketing Site & Interactive API Docs** (`/` and `/docs`)
- **Authentication & Multi-Organization RBAC** (`/auth/*`, `/dashboard/team`, `/dashboard/settings`) with `OWNER`, `ADMIN`, `DEVELOPER`, `ANALYST`, and `VIEWER` roles.
- **Individual Identity Verification**: Government ID upload (encrypted AES-256-GCM at rest with retention auto-purge), OCR extraction stored separately from authenticity checks, live camera selfie capture, liveness anti-spoofing guard, and manual review queue.
- **Business Verification & Intelligent Caching**: Company registry verification with tenant-safe public-fact caching (`VerificationCache`), configurable TTLs, cache invalidation, and real-time cost-savings analytics.
- **Visual Verification Flow Builder** (`/dashboard/builder`): 3-panel drag-and-drop workflow editor with step properties, branding customization, live preview, versioning, and publishing.
- **Developer Platform (`/api/v1/*`)**: Scoped `ort_test_` / `ort_live_` API keys (SHA-256 hashed), rate limiting, idempotency keys, request IDs, and HMAC-SHA256 signed webhooks with retries and replay.
- **Charlotte AI & MCP Server** (`/dashboard/ai`, `/api/mcp`, `npm run mcp`): Configurable LLM assistant (OpenAI, Anthropic, Gemini) and authenticated MCP tools for ChatGPT & Claude.
- **Custom Pricing & Billing** (`/dashboard/billing`): Server-side price calculation supporting Absorb, Pass-Through, and Markup models, transaction ledger, and invoicing.

## Quick Start (Local Development)

1. Copy `.env.example` to `.env` (configured for the PostgreSQL service in `docker-compose.yml` and development mock providers).
2. Start PostgreSQL: `docker compose up -d postgres`.
3. Install dependencies:
   ```bash
   pnpm install
   ```
4. Initialize the database and seed providers:
   ```bash
   pnpm prisma generate
   pnpm prisma db push
   pnpm db:seed
   ```
5. Run automated tests, typecheck, and dev server:
   ```bash
   pnpm test
   pnpm typecheck
   pnpm dev
   ```

## Production Deployment

- Use `docker-compose.yml` for PostgreSQL 16, Redis 7, and the Next.js standalone container.
- Set `ORTEYO_ALLOW_DEV_MOCK="false"` and configure live provider credentials in `.env` or `/dashboard/integrations`:
  - **Document / OCR / Liveness**: `DOCUMENT_VERIFICATION_PROVIDER`, `FACE_LIVENESS_PROVIDER`, Mindee / Onfido / AWS Rekognition keys.
  - **Business Registries**: `BUSINESS_REGISTRY_PROVIDER`, `OPENCORPORATES_API_KEY`, `COMPANIES_HOUSE_API_KEY`.
  - **Storage**: `STORAGE_PROVIDER="s3"` with `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.
  - **Payments**: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`.
  - **Charlotte AI**: `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `GEMINI_API_KEY`.

## Privacy & Legal Notice

Orteyo implements technical safeguards (AES-256-GCM encryption at rest, short-lived signed document URLs, configurable retention auto-purge, RBAC, and audit logging) aligned with data protection principles such as Kenya's Data Protection Act. Technical controls alone do not constitute legal compliance; engage qualified legal counsel to review retention periods, cross-border transfers, and consent notices for your jurisdiction.

<!-- GitHub integration write-access test: 2026-12-14 -->
