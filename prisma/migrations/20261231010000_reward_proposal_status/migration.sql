-- AlterTable
ALTER TABLE "Reward" ADD COLUMN "proposalRejected" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Reward" ADD COLUMN "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "Reward_proposedById_idx" ON "Reward"("proposedById");
