-- CreateTable
CREATE TABLE "user_valuation_assumptions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "costOfDebtOverride" DOUBLE PRECISION,
    "costOfDebtOverrideSource" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_valuation_assumptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "valuation_models" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "workspaceId" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "latestVersion" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "valuation_models_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "valuation_model_versions" (
    "id" TEXT NOT NULL,
    "modelId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "createdByUserId" TEXT NOT NULL,
    "note" TEXT,
    "assumptions" JSONB NOT NULL,
    "scenarioDeltas" JSONB,
    "inputsSnapshot" JSONB NOT NULL,
    "outputsSnapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "valuation_model_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_valuation_assumptions_userId_companyId_key" ON "user_valuation_assumptions"("userId", "companyId");

-- CreateIndex
CREATE INDEX "valuation_models_companyId_ownerUserId_idx" ON "valuation_models"("companyId", "ownerUserId");

-- CreateIndex
CREATE INDEX "valuation_models_workspaceId_idx" ON "valuation_models"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "valuation_model_versions_modelId_version_key" ON "valuation_model_versions"("modelId", "version");

-- AddForeignKey
ALTER TABLE "user_valuation_assumptions" ADD CONSTRAINT "user_valuation_assumptions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_valuation_assumptions" ADD CONSTRAINT "user_valuation_assumptions_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "valuation_models" ADD CONSTRAINT "valuation_models_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "valuation_models" ADD CONSTRAINT "valuation_models_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "valuation_models" ADD CONSTRAINT "valuation_models_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "valuation_model_versions" ADD CONSTRAINT "valuation_model_versions_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "valuation_models"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "valuation_model_versions" ADD CONSTRAINT "valuation_model_versions_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
