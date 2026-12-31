-- RedefineTables
-- SQLite cannot ADD COLUMN with DEFAULT CURRENT_TIMESTAMP when Reward already has rows.
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Reward" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "pointsCost" INTEGER NOT NULL,
    "imageUrl" TEXT,
    "timeMinutes" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "proposedById" TEXT,
    "createdById" TEXT,
    "categoryId" TEXT,
    "proposalRejected" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Reward_proposedById_fkey" FOREIGN KEY ("proposedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Reward_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Reward_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Reward" ("id", "title", "pointsCost", "imageUrl", "timeMinutes", "isActive", "proposedById", "createdById", "categoryId", "proposalRejected", "createdAt")
SELECT "id", "title", "pointsCost", "imageUrl", "timeMinutes", "isActive", "proposedById", "createdById", "categoryId", false, CURRENT_TIMESTAMP FROM "Reward";
DROP TABLE "Reward";
ALTER TABLE "new_Reward" RENAME TO "Reward";
CREATE INDEX "Reward_createdById_idx" ON "Reward"("createdById");
CREATE INDEX "Reward_proposedById_idx" ON "Reward"("proposedById");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
