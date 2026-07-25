-- CreateEnum
CREATE TYPE "Discipline" AS ENUM ('BOULDER', 'ROPE');

-- CreateEnum
CREATE TYPE "SessionFormat" AS ENUM ('HISTOGRAM', 'COMPETITION');

-- CreateTable
CREATE TABLE "GradeScale" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "discipline" "Discipline",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GradeScale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Grade" (
    "id" TEXT NOT NULL,
    "scaleId" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "label" TEXT NOT NULL,

    CONSTRAINT "Grade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClimbingSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "discipline" "Discipline" NOT NULL DEFAULT 'BOULDER',
    "format" "SessionFormat" NOT NULL DEFAULT 'HISTOGRAM',
    "scaleId" TEXT,
    "compConfig" JSONB,
    "durationMin" INTEGER,
    "kcal" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClimbingSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SessionEntry" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "gradeId" TEXT,
    "count" INTEGER NOT NULL,

    CONSTRAINT "SessionEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompetitionEntry" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "zonesReached" INTEGER NOT NULL DEFAULT 0,
    "top" BOOLEAN NOT NULL DEFAULT false,
    "flash" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "CompetitionEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GradeScale_userId_idx" ON "GradeScale"("userId");

-- CreateIndex
CREATE INDEX "Grade_scaleId_idx" ON "Grade"("scaleId");

-- CreateIndex
CREATE UNIQUE INDEX "Grade_scaleId_rank_key" ON "Grade"("scaleId", "rank");

-- CreateIndex
CREATE INDEX "ClimbingSession_userId_date_idx" ON "ClimbingSession"("userId", "date");

-- CreateIndex
CREATE INDEX "SessionEntry_sessionId_idx" ON "SessionEntry"("sessionId");

-- CreateIndex
CREATE INDEX "CompetitionEntry_sessionId_idx" ON "CompetitionEntry"("sessionId");

-- AddForeignKey
ALTER TABLE "GradeScale" ADD CONSTRAINT "GradeScale_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Grade" ADD CONSTRAINT "Grade_scaleId_fkey" FOREIGN KEY ("scaleId") REFERENCES "GradeScale"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClimbingSession" ADD CONSTRAINT "ClimbingSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClimbingSession" ADD CONSTRAINT "ClimbingSession_scaleId_fkey" FOREIGN KEY ("scaleId") REFERENCES "GradeScale"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionEntry" ADD CONSTRAINT "SessionEntry_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ClimbingSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionEntry" ADD CONSTRAINT "SessionEntry_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "Grade"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompetitionEntry" ADD CONSTRAINT "CompetitionEntry_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ClimbingSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
