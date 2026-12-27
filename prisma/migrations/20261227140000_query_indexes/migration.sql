-- CreateIndex
CREATE INDEX "Transaction_userId_timestamp_idx" ON "Transaction"("userId", "timestamp");

-- CreateIndex
CREATE INDEX "MissionSubmission_missionId_idx" ON "MissionSubmission"("missionId");

-- CreateIndex
CREATE INDEX "MissionSubmission_submittedAt_idx" ON "MissionSubmission"("submittedAt");

-- CreateIndex
CREATE INDEX "Redemption_rewardId_idx" ON "Redemption"("rewardId");

-- CreateIndex
CREATE INDEX "Mission_createdById_idx" ON "Mission"("createdById");
