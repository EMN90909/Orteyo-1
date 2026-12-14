ALTER TABLE "IdempotencyRecord" ADD COLUMN "projectId" TEXT;

-- Assign any records left outside the first backfill (including AI-only organizations)
-- to the oldest existing project, creating a legacy project only where necessary.
INSERT INTO "Project" ("id", "organizationId", "name", "slug", "description", "status", "createdAt", "updatedAt")
SELECT 'legacy_repair_' || md5(o."id"), o."id", 'Existing project', 'existing-project', 'Project created to retain pre-project resources.', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Organization" o
WHERE NOT EXISTS (SELECT 1 FROM "Project" p WHERE p."organizationId" = o."id")
AND (
  EXISTS (SELECT 1 FROM "AiConversation" x WHERE x."organizationId" = o."id" AND x."projectId" IS NULL)
  OR EXISTS (SELECT 1 FROM "VerificationFlow" x WHERE x."organizationId" = o."id" AND x."projectId" IS NULL)
  OR EXISTS (SELECT 1 FROM "Verification" x WHERE x."organizationId" = o."id" AND x."projectId" IS NULL)
  OR EXISTS (SELECT 1 FROM "ApiKey" x WHERE x."organizationId" = o."id" AND x."projectId" IS NULL)
  OR EXISTS (SELECT 1 FROM "Webhook" x WHERE x."organizationId" = o."id" AND x."projectId" IS NULL)
  OR EXISTS (SELECT 1 FROM "Individual" x WHERE x."organizationId" = o."id" AND x."projectId" IS NULL)
  OR EXISTS (SELECT 1 FROM "Business" x WHERE x."organizationId" = o."id" AND x."projectId" IS NULL)
  OR EXISTS (SELECT 1 FROM "UsageRecord" x WHERE x."organizationId" = o."id" AND x."projectId" IS NULL)
  OR EXISTS (SELECT 1 FROM "IdempotencyRecord" x WHERE x."organizationId" = o."id" AND x."projectId" IS NULL)
);

INSERT INTO "ProjectEnvironment" ("id", "projectId", "name", "publicId", "createdAt", "updatedAt")
SELECT 'repair_env_' || md5(p."id"), p."id", 'development', 'pub_repair_' || md5(p."id"), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Project" p
WHERE p."slug" = 'existing-project'
AND NOT EXISTS (SELECT 1 FROM "ProjectEnvironment" e WHERE e."projectId" = p."id");

UPDATE "AiConversation" x SET "projectId" = p."id" FROM "Project" p WHERE x."organizationId" = p."organizationId" AND x."projectId" IS NULL AND p."id" = (SELECT p2."id" FROM "Project" p2 WHERE p2."organizationId" = x."organizationId" ORDER BY p2."createdAt", p2."id" LIMIT 1);
UPDATE "VerificationFlow" x SET "projectId" = p."id" FROM "Project" p WHERE x."organizationId" = p."organizationId" AND x."projectId" IS NULL AND p."id" = (SELECT p2."id" FROM "Project" p2 WHERE p2."organizationId" = x."organizationId" ORDER BY p2."createdAt", p2."id" LIMIT 1);
UPDATE "Verification" x SET "projectId" = p."id" FROM "Project" p WHERE x."organizationId" = p."organizationId" AND x."projectId" IS NULL AND p."id" = (SELECT p2."id" FROM "Project" p2 WHERE p2."organizationId" = x."organizationId" ORDER BY p2."createdAt", p2."id" LIMIT 1);
UPDATE "ApiKey" x SET "projectId" = p."id" FROM "Project" p WHERE x."organizationId" = p."organizationId" AND x."projectId" IS NULL AND p."id" = (SELECT p2."id" FROM "Project" p2 WHERE p2."organizationId" = x."organizationId" ORDER BY p2."createdAt", p2."id" LIMIT 1);
UPDATE "Webhook" x SET "projectId" = p."id" FROM "Project" p WHERE x."organizationId" = p."organizationId" AND x."projectId" IS NULL AND p."id" = (SELECT p2."id" FROM "Project" p2 WHERE p2."organizationId" = x."organizationId" ORDER BY p2."createdAt", p2."id" LIMIT 1);
UPDATE "Individual" x SET "projectId" = p."id" FROM "Project" p WHERE x."organizationId" = p."organizationId" AND x."projectId" IS NULL AND p."id" = (SELECT p2."id" FROM "Project" p2 WHERE p2."organizationId" = x."organizationId" ORDER BY p2."createdAt", p2."id" LIMIT 1);
UPDATE "Business" x SET "projectId" = p."id" FROM "Project" p WHERE x."organizationId" = p."organizationId" AND x."projectId" IS NULL AND p."id" = (SELECT p2."id" FROM "Project" p2 WHERE p2."organizationId" = x."organizationId" ORDER BY p2."createdAt", p2."id" LIMIT 1);
UPDATE "UsageRecord" x SET "projectId" = p."id" FROM "Project" p WHERE x."organizationId" = p."organizationId" AND x."projectId" IS NULL AND p."id" = (SELECT p2."id" FROM "Project" p2 WHERE p2."organizationId" = x."organizationId" ORDER BY p2."createdAt", p2."id" LIMIT 1);
UPDATE "IdempotencyRecord" x SET "projectId" = p."id" FROM "Project" p WHERE x."organizationId" = p."organizationId" AND x."projectId" IS NULL AND p."id" = (SELECT p2."id" FROM "Project" p2 WHERE p2."organizationId" = x."organizationId" ORDER BY p2."createdAt", p2."id" LIMIT 1);

INSERT INTO "ProjectMember" ("id", "projectId", "userId", "role", "createdAt")
SELECT 'repair_member_' || md5(p."id" || m."userId"), p."id", m."userId", m."role", CURRENT_TIMESTAMP
FROM "Project" p JOIN "OrganizationMember" m ON m."organizationId" = p."organizationId"
WHERE p."slug" = 'existing-project'
ON CONFLICT ("projectId", "userId") DO NOTHING;

UPDATE "Session" s SET "activeProjectId" = p."id" FROM "Project" p WHERE s."activeProjectId" IS NULL AND s."activeOrgId" = p."organizationId" AND p."id" = (SELECT p2."id" FROM "Project" p2 WHERE p2."organizationId" = s."activeOrgId" ORDER BY p2."createdAt", p2."id" LIMIT 1);

ALTER TABLE "Project" ADD CONSTRAINT "Project_id_organizationId_key" UNIQUE ("id", "organizationId");

DROP INDEX "IdempotencyRecord_organizationId_key_path_key";
ALTER TABLE "IdempotencyRecord" ALTER COLUMN "projectId" SET NOT NULL;
ALTER TABLE "IdempotencyRecord" ADD CONSTRAINT "IdempotencyRecord_projectId_organizationId_fkey" FOREIGN KEY ("projectId", "organizationId") REFERENCES "Project"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE UNIQUE INDEX "IdempotencyRecord_projectId_key_path_key" ON "IdempotencyRecord"("projectId", "key", "path");
CREATE INDEX "IdempotencyRecord_projectId_expiresAt_idx" ON "IdempotencyRecord"("projectId", "expiresAt");

ALTER TABLE "ApiKey" DROP CONSTRAINT "ApiKey_projectId_fkey";
ALTER TABLE "ApiKey" ALTER COLUMN "projectId" SET NOT NULL;
ALTER TABLE "ApiKey" ADD CONSTRAINT "ApiKey_projectId_organizationId_fkey" FOREIGN KEY ("projectId", "organizationId") REFERENCES "Project"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Verification" DROP CONSTRAINT "Verification_projectId_fkey";
ALTER TABLE "Verification" ALTER COLUMN "projectId" SET NOT NULL;
ALTER TABLE "Verification" ADD CONSTRAINT "Verification_projectId_organizationId_fkey" FOREIGN KEY ("projectId", "organizationId") REFERENCES "Project"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VerificationFlow" DROP CONSTRAINT "VerificationFlow_projectId_fkey";
ALTER TABLE "VerificationFlow" ALTER COLUMN "projectId" SET NOT NULL;
ALTER TABLE "VerificationFlow" ADD CONSTRAINT "VerificationFlow_projectId_organizationId_fkey" FOREIGN KEY ("projectId", "organizationId") REFERENCES "Project"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Webhook" DROP CONSTRAINT "Webhook_projectId_fkey";
ALTER TABLE "Webhook" ALTER COLUMN "projectId" SET NOT NULL;
ALTER TABLE "Webhook" ADD CONSTRAINT "Webhook_projectId_organizationId_fkey" FOREIGN KEY ("projectId", "organizationId") REFERENCES "Project"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiConversation" DROP CONSTRAINT "AiConversation_projectId_fkey";
ALTER TABLE "AiConversation" ALTER COLUMN "projectId" SET NOT NULL;
ALTER TABLE "AiConversation" ADD CONSTRAINT "AiConversation_projectId_organizationId_fkey" FOREIGN KEY ("projectId", "organizationId") REFERENCES "Project"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Individual" DROP CONSTRAINT "Individual_projectId_fkey";
ALTER TABLE "Individual" ALTER COLUMN "projectId" SET NOT NULL;
ALTER TABLE "Individual" ADD CONSTRAINT "Individual_projectId_organizationId_fkey" FOREIGN KEY ("projectId", "organizationId") REFERENCES "Project"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Business" DROP CONSTRAINT "Business_projectId_fkey";
ALTER TABLE "Business" ALTER COLUMN "projectId" SET NOT NULL;
ALTER TABLE "Business" ADD CONSTRAINT "Business_projectId_organizationId_fkey" FOREIGN KEY ("projectId", "organizationId") REFERENCES "Project"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UsageRecord" DROP CONSTRAINT "UsageRecord_projectId_fkey";
ALTER TABLE "UsageRecord" ALTER COLUMN "projectId" SET NOT NULL;
ALTER TABLE "UsageRecord" ADD CONSTRAINT "UsageRecord_projectId_organizationId_fkey" FOREIGN KEY ("projectId", "organizationId") REFERENCES "Project"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "Verification_projectId_status_idx" ON "Verification"("projectId", "status");
CREATE INDEX "UsageRecord_projectId_metricType_idx" ON "UsageRecord"("projectId", "metricType");
