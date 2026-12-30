-- AlterTable
ALTER TABLE "Reward" ADD COLUMN "createdById" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Kid proposals already record who suggested the coupon.
UPDATE "Reward" SET "createdById" = "proposedById" WHERE "createdById" IS NULL AND "proposedById" IS NOT NULL;

-- CreateIndex
CREATE INDEX "Reward_createdById_idx" ON "Reward"("createdById");
