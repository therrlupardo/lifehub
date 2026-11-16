-- NotificationRule (#118) replaces ReminderRule: a kind, a Rytm and a time on
-- the 15-minute grid instead of routine × weekday mask × full hour.

-- CreateTable
CREATE TABLE "NotificationRule" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "rhythm" JSONB NOT NULL,
    "time" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "routineId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotificationRule_pkey" PRIMARY KEY ("id"),
    -- Domain guards the API validates too: HH:MM on the 15-minute grid, a
    -- Rytm object with a known type, and a routine for every routine rule.
    CONSTRAINT "NotificationRule_time_check" CHECK ("time" ~ '^([01][0-9]|2[0-3]):(00|15|30|45)$'),
    CONSTRAINT "NotificationRule_rhythm_check" CHECK (
        jsonb_typeof("rhythm") = 'object'
        AND "rhythm"->>'type' IN ('daily', 'weekdays', 'monthDays')
    ),
    CONSTRAINT "NotificationRule_routineId_check" CHECK (("kind" = 'routine') = ("routineId" IS NOT NULL))
);

-- CreateIndex
CREATE INDEX "NotificationRule_userId_kind_idx" ON "NotificationRule"("userId", "kind");

-- CreateIndex
CREATE INDEX "NotificationRule_time_enabled_idx" ON "NotificationRule"("time", "enabled");

-- CreateIndex
CREATE INDEX "NotificationRule_routineId_idx" ON "NotificationRule"("routineId");

-- AddForeignKey
ALTER TABLE "NotificationRule" ADD CONSTRAINT "NotificationRule_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationRule" ADD CONSTRAINT "NotificationRule_routineId_fkey" FOREIGN KEY ("routineId") REFERENCES "Routine"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Copy every ReminderRule as a routine rule, keeping its id: the weekday mask
-- (bit 0 = Monday … bit 6 = Sunday) becomes a weekdays Rytm (0 = Monday …),
-- the full hour becomes HH:00.
INSERT INTO "NotificationRule" ("id", "userId", "kind", "rhythm", "time", "enabled", "routineId", "createdAt")
SELECT
    "id",
    "userId",
    'routine',
    jsonb_build_object(
        'type', 'weekdays',
        'weekdays', (
            SELECT jsonb_agg("weekday" ORDER BY "weekday")
            FROM generate_series(0, 6) AS "weekday"
            WHERE ("daysOfWeek" & (1 << "weekday")) <> 0
        )
    ),
    lpad("hour"::text, 2, '0') || ':00',
    "enabled",
    "routineId",
    "createdAt"
FROM "ReminderRule";

-- DropTable
DROP TABLE "ReminderRule";
