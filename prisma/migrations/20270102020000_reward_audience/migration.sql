-- SQLite-safe on tables that already have rows:
-- ADD COLUMN uses a constant default, and the join table is new.
ALTER TABLE "Reward" ADD COLUMN "audience" TEXT NOT NULL DEFAULT 'EVERYONE';

CREATE TABLE "RewardAudienceMember" (
    "rewardId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    PRIMARY KEY ("rewardId", "userId"),
    CONSTRAINT "RewardAudienceMember_rewardId_fkey" FOREIGN KEY ("rewardId") REFERENCES "Reward" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RewardAudienceMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "RewardAudienceMember_userId_idx" ON "RewardAudienceMember"("userId");
