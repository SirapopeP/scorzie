-- AlterTable
ALTER TABLE "Reward" ADD COLUMN "timeMinutes" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "TimePool" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "weekdayQuotaMinutes" INTEGER NOT NULL DEFAULT 120,
    "weekendQuotaMinutes" INTEGER NOT NULL DEFAULT 180,
    "label" TEXT,
    "poolDate" TEXT NOT NULL DEFAULT '',
    "remainingSeconds" INTEGER NOT NULL DEFAULT 0,
    "bonusSeconds" INTEGER NOT NULL DEFAULT 0,
    "runningSince" DATETIME,
    CONSTRAINT "TimePool_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "TimePool_userId_key" ON "TimePool"("userId");

-- Backfill a default daily pool for every existing family member.
INSERT INTO "TimePool" (
    "id",
    "userId",
    "weekdayQuotaMinutes",
    "weekendQuotaMinutes",
    "poolDate",
    "remainingSeconds",
    "bonusSeconds"
)
SELECT
    "id",
    "id",
    120,
    180,
    '',
    0,
    0
FROM "User";
