CREATE TABLE "Project" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Project_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Project_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Project_organizationId_slug_key" ON "Project"("organizationId", "slug");
CREATE INDEX "Project_organizationId_status_idx" ON "Project"("organizationId", "status");

CREATE TABLE "ProjectMember" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'DEVELOPER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProjectMember_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ProjectMember_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProjectMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ProjectMember_projectId_userId_key" ON "ProjectMember"("projectId", "userId");
CREATE INDEX "ProjectMember_userId_idx" ON "ProjectMember"("userId");

CREATE TABLE "ProjectEnvironment" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'development',
    "publicId" TEXT NOT NULL,
    "settingsJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProjectEnvironment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ProjectEnvironment_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ProjectEnvironment_publicId_key" ON "ProjectEnvironment"("publicId");
CREATE UNIQUE INDEX "ProjectEnvironment_projectId_name_key" ON "ProjectEnvironment"("projectId", "name");

CREATE TABLE "ProjectIntegration" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "providerSlug" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DISCONNECTED',
    "encryptedConfig" TEXT,
    "publicConfigJson" TEXT NOT NULL DEFAULT '{}',
    "connectedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProjectIntegration_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ProjectIntegration_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ProjectIntegration_projectId_providerSlug_key" ON "ProjectIntegration"("projectId", "providerSlug");
CREATE INDEX "ProjectIntegration_projectId_idx" ON "ProjectIntegration"("projectId");

CREATE TABLE "ProjectSDK" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'typescript',
    "framework" TEXT,
    "repository" TEXT,
    "branch" TEXT,
    "pullRequestUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'GENERATED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProjectSDK_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ProjectSDK_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ProjectSDK_projectId_createdAt_idx" ON "ProjectSDK"("projectId", "createdAt");

ALTER TABLE "Session" ADD COLUMN "activeProjectId" TEXT;
ALTER TABLE "Invitation" ADD COLUMN "projectId" TEXT;
ALTER TABLE "ApiKey" ADD COLUMN "projectId" TEXT;
ALTER TABLE "Verification" ADD COLUMN "projectId" TEXT;
ALTER TABLE "VerificationFlow" ADD COLUMN "projectId" TEXT;
ALTER TABLE "Webhook" ADD COLUMN "projectId" TEXT;
ALTER TABLE "AiConversation" ADD COLUMN "projectId" TEXT;
ALTER TABLE "Individual" ADD COLUMN "projectId" TEXT;
ALTER TABLE "Business" ADD COLUMN "projectId" TEXT;
ALTER TABLE "UsageRecord" ADD COLUMN "projectId" TEXT;

ALTER TABLE "ApiKey" ADD CONSTRAINT "ApiKey_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Verification" ADD CONSTRAINT "Verification_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VerificationFlow" ADD CONSTRAINT "VerificationFlow_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Webhook" ADD CONSTRAINT "Webhook_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiConversation" ADD CONSTRAINT "AiConversation_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Individual" ADD CONSTRAINT "Individual_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Business" ADD CONSTRAINT "Business_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UsageRecord" ADD CONSTRAINT "UsageRecord_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Preserve historical data by placing each organization's existing resources in a legacy project.
INSERT INTO "Project" ("id", "organizationId", "name", "slug", "description", "status", "createdAt", "updatedAt")
SELECT 'legacy_' || md5(o."id"), o."id", 'Existing project', 'existing-project', 'Project created to retain pre-project resources.', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Organization" o
WHERE EXISTS (SELECT 1 FROM "VerificationFlow" f WHERE f."organizationId" = o."id")
   OR EXISTS (SELECT 1 FROM "Verification" v WHERE v."organizationId" = o."id")
   OR EXISTS (SELECT 1 FROM "ApiKey" k WHERE k."organizationId" = o."id")
   OR EXISTS (SELECT 1 FROM "Webhook" w WHERE w."organizationId" = o."id")
   OR EXISTS (SELECT 1 FROM "Individual" i WHERE i."organizationId" = o."id")
   OR EXISTS (SELECT 1 FROM "Business" b WHERE b."organizationId" = o."id")
   OR EXISTS (SELECT 1 FROM "UsageRecord" u WHERE u."organizationId" = o."id")
   OR EXISTS (SELECT 1 FROM "Integration" i WHERE i."organizationId" = o."id");
INSERT INTO "ProjectEnvironment" ("id", "projectId", "name", "publicId", "createdAt", "updatedAt")
SELECT 'legacy_env_' || md5(p."id"), p."id", 'development', 'pub_' || md5(p."id"), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP FROM "Project" p;
UPDATE "VerificationFlow" f SET "projectId" = p."id" FROM "Project" p WHERE p."organizationId" = f."organizationId" AND p."slug" = 'existing-project';
UPDATE "Verification" v SET "projectId" = p."id" FROM "Project" p WHERE p."organizationId" = v."organizationId" AND p."slug" = 'existing-project';
UPDATE "ApiKey" k SET "projectId" = p."id" FROM "Project" p WHERE p."organizationId" = k."organizationId" AND p."slug" = 'existing-project';
UPDATE "Webhook" w SET "projectId" = p."id" FROM "Project" p WHERE p."organizationId" = w."organizationId" AND p."slug" = 'existing-project';
UPDATE "AiConversation" c SET "projectId" = p."id" FROM "Project" p WHERE p."organizationId" = c."organizationId" AND p."slug" = 'existing-project';
UPDATE "Individual" i SET "projectId" = p."id" FROM "Project" p WHERE p."organizationId" = i."organizationId" AND p."slug" = 'existing-project';
UPDATE "Business" b SET "projectId" = p."id" FROM "Project" p WHERE p."organizationId" = b."organizationId" AND p."slug" = 'existing-project';
UPDATE "UsageRecord" u SET "projectId" = p."id" FROM "Project" p WHERE p."organizationId" = u."organizationId" AND p."slug" = 'existing-project';
INSERT INTO "ProjectMember" ("id", "projectId", "userId", "role", "createdAt")
SELECT 'legacy_member_' || md5(p."id" || m."userId"), p."id", m."userId", m."role", CURRENT_TIMESTAMP
FROM "Project" p JOIN "OrganizationMember" m ON m."organizationId" = p."organizationId"
WHERE p."slug" = 'existing-project';
UPDATE "Session" s SET "activeProjectId" = p."id" FROM "Project" p WHERE p."organizationId" = s."activeOrgId" AND s."activeProjectId" IS NULL AND p."slug" = 'existing-project';

CREATE INDEX "ApiKey_projectId_environment_idx" ON "ApiKey"("projectId", "environment");
CREATE INDEX "Verification_projectId_createdAt_idx" ON "Verification"("projectId", "createdAt");
CREATE INDEX "VerificationFlow_projectId_idx" ON "VerificationFlow"("projectId");
CREATE INDEX "Webhook_projectId_idx" ON "Webhook"("projectId");
CREATE INDEX "AiConversation_projectId_userId_idx" ON "AiConversation"("projectId", "userId");
CREATE INDEX "Individual_projectId_idx" ON "Individual"("projectId");
CREATE INDEX "Business_projectId_idx" ON "Business"("projectId");
CREATE INDEX "UsageRecord_projectId_createdAt_idx" ON "UsageRecord"("projectId", "createdAt");
