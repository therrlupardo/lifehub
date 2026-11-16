-- Plan dnia Przypomnienia (#126): Poranny przegląd ('morning-review') and
-- Wieczorne planowanie ('evening-planning') are NotificationRule kinds with
-- only the timing columns — NotificationRule_routineId_check and
-- NotificationRule_custom_check already keep routineId and the custom columns
-- null for them. NotificationDefaults marks a module's default rules as given
-- to the user once, so deleting them never brings them back.

-- CreateTable
CREATE TABLE "NotificationDefaults" (
    "userId" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotificationDefaults_pkey" PRIMARY KEY ("userId","module"),
    -- NotificationDefaultsModule in @lifehub/domain.
    CONSTRAINT "NotificationDefaults_module_check" CHECK ("module" IN ('day-plan'))
);

-- AddForeignKey
ALTER TABLE "NotificationDefaults" ADD CONSTRAINT "NotificationDefaults_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Only the kinds of NotificationKind in @lifehub/domain.
ALTER TABLE "NotificationRule" ADD CONSTRAINT "NotificationRule_kind_check" CHECK (
    "kind" IN ('routine', 'custom', 'morning-review', 'evening-planning')
);
