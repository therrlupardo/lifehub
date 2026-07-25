-- CreateEnum
CREATE TYPE "GoalShape" AS ENUM ('CUMULATIVE', 'THRESHOLD');

-- CreateEnum
CREATE TYPE "Comparator" AS ENUM ('GTE', 'LTE');

-- CreateEnum
CREATE TYPE "TargetKind" AS ENUM ('FIXED', 'CALENDAR');

-- CreateTable
CREATE TABLE "Goal" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "params" JSONB NOT NULL DEFAULT '{}',
    "shape" "GoalShape" NOT NULL,
    "comparator" "Comparator" NOT NULL,
    "targetKind" "TargetKind" NOT NULL,
    "targetValue" DOUBLE PRECISION,
    "targetFactor" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Goal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ManualEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "goalId" TEXT NOT NULL,
    "eventDate" DATE NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ManualEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Goal_userId_year_idx" ON "Goal"("userId", "year");

-- CreateIndex
CREATE INDEX "ManualEntry_userId_goalId_idx" ON "ManualEntry"("userId", "goalId");

-- AddForeignKey
ALTER TABLE "Goal" ADD CONSTRAINT "Goal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualEntry" ADD CONSTRAINT "ManualEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualEntry" ADD CONSTRAINT "ManualEntry_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "Goal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
