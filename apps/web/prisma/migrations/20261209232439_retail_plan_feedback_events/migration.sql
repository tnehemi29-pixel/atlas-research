-- CreateEnum
CREATE TYPE "RetailPlan" AS ENUM ('BETA', 'FREE', 'PLUS');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "retailPlan" "RetailPlan" NOT NULL DEFAULT 'BETA';

-- CreateTable
CREATE TABLE "beta_feedback" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "kind" TEXT NOT NULL,
    "page" TEXT NOT NULL,
    "ticker" TEXT,
    "rating" INTEGER,
    "answers" JSONB NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "beta_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_events" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "event" TEXT NOT NULL,
    "ticker" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "beta_feedback_kind_createdAt_idx" ON "beta_feedback"("kind", "createdAt");

-- CreateIndex
CREATE INDEX "product_events_event_createdAt_idx" ON "product_events"("event", "createdAt");

-- AddForeignKey
ALTER TABLE "beta_feedback" ADD CONSTRAINT "beta_feedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_events" ADD CONSTRAINT "product_events_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
