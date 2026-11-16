-- Plan dnia (#121): DayPlan per user and Polish calendar day, its Zadania
-- (one-off, occurrences of a Zadanie cykliczne, Nadrobienie copies) and the
-- Zadanie cykliczne templates with a Rytm. Model: docs/day-plan.md.

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('TODO', 'DONE', 'SKIPPED');

-- CreateEnum
CREATE TYPE "CatchUpOutcome" AS ENUM ('ACCEPTED', 'DISMISSED');

-- CreateTable
CREATE TABLE "DayPlan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "plannedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DayPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DayPlanTask" (
    "id" TEXT NOT NULL,
    "dayPlanId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "note" TEXT,
    "status" "TaskStatus" NOT NULL DEFAULT 'TODO',
    "completedAt" TIMESTAMP(3),
    "position" INTEGER NOT NULL,
    "recurringTaskId" TEXT,
    "copiedFromId" TEXT,
    "catchUpOutcome" "CatchUpOutcome",
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DayPlanTask_pkey" PRIMARY KEY ("id"),
    -- Domain guards the API keeps too: completedAt exactly for done Zadania;
    -- only one-offs are caught up (copy or outcome); only occurrences are
    -- soft-deleted (tombstones that stop re-materialization).
    CONSTRAINT "DayPlanTask_completedAt_check" CHECK (("status" = 'DONE') = ("completedAt" IS NOT NULL)),
    CONSTRAINT "DayPlanTask_catchUp_check" CHECK (
        "recurringTaskId" IS NULL OR ("copiedFromId" IS NULL AND "catchUpOutcome" IS NULL)
    ),
    CONSTRAINT "DayPlanTask_deletedAt_check" CHECK ("deletedAt" IS NULL OR "recurringTaskId" IS NOT NULL),
    CONSTRAINT "DayPlanTask_title_check" CHECK (length(btrim("title")) > 0)
);

-- CreateTable
CREATE TABLE "RecurringTask" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "note" TEXT,
    "rhythm" JSONB NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecurringTask_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "RecurringTask_rhythm_check" CHECK (
        jsonb_typeof("rhythm") = 'object'
        AND "rhythm"->>'type' IN ('daily', 'weekdays', 'monthDays')
    ),
    CONSTRAINT "RecurringTask_title_check" CHECK (length(btrim("title")) > 0)
);

-- CreateIndex
CREATE UNIQUE INDEX "DayPlan_userId_date_key" ON "DayPlan"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "DayPlanTask_copiedFromId_key" ON "DayPlanTask"("copiedFromId");

-- CreateIndex
CREATE INDEX "DayPlanTask_dayPlanId_position_idx" ON "DayPlanTask"("dayPlanId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "DayPlanTask_recurringTaskId_dayPlanId_key" ON "DayPlanTask"("recurringTaskId", "dayPlanId");

-- CreateIndex
CREATE INDEX "RecurringTask_userId_idx" ON "RecurringTask"("userId");

-- AddForeignKey
ALTER TABLE "DayPlan" ADD CONSTRAINT "DayPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DayPlanTask" ADD CONSTRAINT "DayPlanTask_dayPlanId_fkey" FOREIGN KEY ("dayPlanId") REFERENCES "DayPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DayPlanTask" ADD CONSTRAINT "DayPlanTask_recurringTaskId_fkey" FOREIGN KEY ("recurringTaskId") REFERENCES "RecurringTask"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DayPlanTask" ADD CONSTRAINT "DayPlanTask_copiedFromId_fkey" FOREIGN KEY ("copiedFromId") REFERENCES "DayPlanTask"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringTask" ADD CONSTRAINT "RecurringTask_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

