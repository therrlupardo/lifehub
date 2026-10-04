-- #67: a HISTOGRAM session holds 1–2 discipline blocks (boulder + rope in one
-- session). Each existing histogram session becomes a single block carrying its
-- former discipline + scale; its entries move under that block (and lose their direct session link).

-- CreateTable
CREATE TABLE "SessionBlock" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "discipline" "Discipline" NOT NULL,
    "scaleId" TEXT NOT NULL,

    CONSTRAINT "SessionBlock_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SessionBlock_scaleId_idx" ON "SessionBlock"("scaleId");

-- CreateIndex
CREATE UNIQUE INDEX "SessionBlock_sessionId_discipline_key" ON "SessionBlock"("sessionId", "discipline");

-- AddForeignKey
ALTER TABLE "SessionBlock" ADD CONSTRAINT "SessionBlock_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ClimbingSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionBlock" ADD CONSTRAINT "SessionBlock_scaleId_fkey" FOREIGN KEY ("scaleId") REFERENCES "GradeScale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill: one block per existing histogram session.
INSERT INTO "SessionBlock" ("id", "sessionId", "discipline", "scaleId")
SELECT gen_random_uuid()::text, "id", "discipline", "scaleId"
FROM "ClimbingSession"
WHERE "format" = 'HISTOGRAM' AND "scaleId" IS NOT NULL;

-- AlterTable: entries hang off their block (added nullable, backfilled, then required).
ALTER TABLE "SessionEntry" ADD COLUMN "blockId" TEXT;

UPDATE "SessionEntry" e
SET "blockId" = b."id"
FROM "SessionBlock" b
WHERE b."sessionId" = e."sessionId";

ALTER TABLE "SessionEntry" ALTER COLUMN "blockId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "SessionEntry_blockId_idx" ON "SessionEntry"("blockId");

-- AddForeignKey
ALTER TABLE "SessionEntry" ADD CONSTRAINT "SessionEntry_blockId_fkey" FOREIGN KEY ("blockId") REFERENCES "SessionBlock"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable: an entry's session is now reached through its block.
ALTER TABLE "SessionEntry" DROP CONSTRAINT "SessionEntry_sessionId_fkey";

DROP INDEX "SessionEntry_sessionId_idx";

ALTER TABLE "SessionEntry" DROP COLUMN "sessionId";

-- AlterTable: session-level discipline now only describes COMPETITION sessions;
-- the scale moved to the blocks.
ALTER TABLE "ClimbingSession" DROP CONSTRAINT "ClimbingSession_scaleId_fkey";

ALTER TABLE "ClimbingSession" ALTER COLUMN "discipline" DROP NOT NULL,
ALTER COLUMN "discipline" DROP DEFAULT;

UPDATE "ClimbingSession" SET "discipline" = NULL WHERE "format" = 'HISTOGRAM';

ALTER TABLE "ClimbingSession" DROP COLUMN "scaleId";
