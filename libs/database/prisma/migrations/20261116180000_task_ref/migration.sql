-- Odwołanie (#125): a Zadanie (and a Zadanie cykliczne, whose occurrences copy
-- it) may point at an object of another module that decides whether it was
-- done on its day. Polymorphic, so no FK — a gone object leaves a plain
-- Zadanie. Kinds mirror TaskRefKind in @lifehub/domain. Model: docs/day-plan.md.

-- AlterTable
ALTER TABLE "DayPlanTask" ADD COLUMN "refId" TEXT,
ADD COLUMN "refKind" TEXT;

-- AlterTable
ALTER TABLE "RecurringTask" ADD COLUMN "refId" TEXT,
ADD COLUMN "refKind" TEXT;

-- Both columns set or both null; only known kinds.
ALTER TABLE "DayPlanTask" ADD CONSTRAINT "DayPlanTask_ref_check" CHECK (
    ("refKind" IS NULL) = ("refId" IS NULL)
    AND ("refKind" IS NULL OR "refKind" IN ('routine'))
);

ALTER TABLE "RecurringTask" ADD CONSTRAINT "RecurringTask_ref_check" CHECK (
    ("refKind" IS NULL) = ("refId" IS NULL)
    AND ("refKind" IS NULL OR "refKind" IN ('routine'))
);
