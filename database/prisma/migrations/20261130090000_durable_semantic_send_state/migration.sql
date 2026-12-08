-- November 30, 2026 (migration 32): durable provider send state and audited
-- resolution of unreported attempt charges, and the prompt-cache write price
-- and reported cache-write tokens.
-- Every semantic-operation attempt is now written IN_FLIGHT, and committed,
-- before its provider request is sent; an attempt whose request was sent but
-- not confirmed by an HTTP response becomes SEND_AMBIGUOUS and is never sent
-- again automatically. Attempts whose charge was not reported can be resolved
-- with an audited entry. Additive only: existing attempts keep every value
-- (their new columns are NULL) and keep their durations.

-- AlterEnum
ALTER TYPE "SemanticOperationStatus" ADD VALUE 'IN_FLIGHT';
ALTER TYPE "SemanticOperationStatus" ADD VALUE 'SEND_AMBIGUOUS';

-- CreateEnum
CREATE TYPE "SemanticAttemptResolution" AS ENUM ('NOT_BILLED', 'BILLED_REPORTED', 'BILLED_WORST_CASE');

-- AlterTable
ALTER TABLE "SemanticOperationAttempt" ALTER COLUMN "durationMs" DROP NOT NULL,
ADD COLUMN     "cacheWriteInputTokens" INTEGER,
ADD COLUMN     "claimAttempt" INTEGER,
ADD COLUMN     "maximumOutputTokens" INTEGER,
ADD COLUMN     "requestInputBytes" INTEGER,
ADD COLUMN     "resolution" "SemanticAttemptResolution",
ADD COLUMN     "resolutionNote" TEXT,
ADD COLUMN     "resolvedAt" TIMESTAMPTZ(3),
ADD COLUMN     "resolvedBy" TEXT,
ADD COLUMN     "sentAt" TIMESTAMPTZ(3),
ADD COLUMN     "worstCaseCost" DECIMAL(18,12);

-- AlterTable: the prompt-cache write price (null: the input price applies).
ALTER TABLE "AiModelPricingConfiguration" ADD COLUMN     "cacheWriteCostPerMillionTokens" DECIMAL(18,6);

-- CreateTable
CREATE TABLE "SemanticOperationAttemptResolution" (
    "id" UUID NOT NULL,
    "attemptId" UUID NOT NULL,
    "resolution" "SemanticAttemptResolution" NOT NULL,
    "cost" DECIMAL(18,12) NOT NULL,
    "outputTokens" INTEGER NOT NULL,
    "previousCost" DECIMAL(18,12),
    "previousOutputTokens" INTEGER,
    "previousResolution" "SemanticAttemptResolution",
    "actor" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SemanticOperationAttemptResolution_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SemanticOperationAttemptResolution_attemptId_createdAt_idx" ON "SemanticOperationAttemptResolution"("attemptId", "createdAt");

-- AddForeignKey
ALTER TABLE "SemanticOperationAttemptResolution" ADD CONSTRAINT "SemanticOperationAttemptResolution_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "SemanticOperationAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;
