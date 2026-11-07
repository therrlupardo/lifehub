-- Routine editing: create / edit / delete routines, custom exercises and the
-- exercise help view.

-- Optional external "how to do it" page of an exercise.
ALTER TABLE "Exercise" ADD COLUMN "helpUrl" TEXT;

-- A routine that already has sessions is archived instead of deleted, so the
-- sessions' FK and history survive.
ALTER TABLE "Routine" ADD COLUMN "archivedAt" TIMESTAMP(3);

-- Snapshot of the routine's item ids at session start: completeness is judged
-- against it, so editing a routine never rewrites past sessions' outcome.
ALTER TABLE "TrainingSession" ADD COLUMN "plannedItemIds" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Backfill: until now completeness was derived from the routine's CURRENT
-- items, so snapshotting them today preserves every existing outcome exactly.
UPDATE "TrainingSession" AS s
SET "plannedItemIds" = COALESCE(
  (
    SELECT array_agg(i."id" ORDER BY i."order")
    FROM "RoutineItem" AS i
    WHERE i."routineId" = s."routineId"
  ),
  ARRAY[]::TEXT[]
);
