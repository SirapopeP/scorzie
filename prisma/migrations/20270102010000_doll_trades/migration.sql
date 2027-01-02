-- New table only: SQLite-safe on databases that already have family rows.
CREATE TABLE "DollTrade" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fromUserId" TEXT NOT NULL,
    "toUserId" TEXT NOT NULL,
    "offeredCatchId" TEXT NOT NULL,
    "requestedCatchId" TEXT,
    "offeredDollId" TEXT NOT NULL,
    "requestedDollId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" DATETIME,
    CONSTRAINT "DollTrade_fromUserId_fkey" FOREIGN KEY ("fromUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DollTrade_toUserId_fkey" FOREIGN KEY ("toUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DollTrade_offeredCatchId_fkey" FOREIGN KEY ("offeredCatchId") REFERENCES "DollCatch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DollTrade_requestedCatchId_fkey" FOREIGN KEY ("requestedCatchId") REFERENCES "DollCatch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "DollTrade_toUserId_status_idx" ON "DollTrade"("toUserId", "status");
CREATE INDEX "DollTrade_fromUserId_status_idx" ON "DollTrade"("fromUserId", "status");
CREATE INDEX "DollTrade_offeredCatchId_status_idx" ON "DollTrade"("offeredCatchId", "status");
CREATE INDEX "DollTrade_requestedCatchId_status_idx" ON "DollTrade"("requestedCatchId", "status");
