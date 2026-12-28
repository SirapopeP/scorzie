-- CreateTable
CREATE TABLE "ClawCabinet" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cycleId" TEXT NOT NULL,
    "resetAt" DATETIME NOT NULL,
    "resetsAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ClawCabinetSlot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cabinetId" TEXT NOT NULL,
    "cycleId" TEXT NOT NULL,
    "slotIndex" INTEGER NOT NULL,
    "dollId" TEXT NOT NULL,
    "caught" BOOLEAN NOT NULL DEFAULT false,
    "caughtAt" DATETIME,
    "caughtById" TEXT,
    CONSTRAINT "ClawCabinetSlot_cabinetId_fkey" FOREIGN KEY ("cabinetId") REFERENCES "ClawCabinet" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ClawPlay" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "cabinetId" TEXT NOT NULL,
    "cycleId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "caughtSlotIndex" INTEGER,
    "caughtDollId" TEXT,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    CONSTRAINT "ClawPlay_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ClawPlay_cabinetId_fkey" FOREIGN KEY ("cabinetId") REFERENCES "ClawCabinet" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DollCatch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "dollId" TEXT NOT NULL,
    "playId" TEXT NOT NULL,
    "caughtAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DollCatch_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DollCatch_playId_fkey" FOREIGN KEY ("playId") REFERENCES "ClawPlay" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "ClawCabinetSlot_cabinetId_cycleId_slotIndex_key" ON "ClawCabinetSlot"("cabinetId", "cycleId", "slotIndex");

-- CreateIndex
CREATE INDEX "ClawCabinetSlot_cabinetId_cycleId_caught_idx" ON "ClawCabinetSlot"("cabinetId", "cycleId", "caught");

-- CreateIndex
CREATE INDEX "ClawPlay_userId_status_idx" ON "ClawPlay"("userId", "status");

-- CreateIndex
CREATE INDEX "ClawPlay_startedAt_idx" ON "ClawPlay"("startedAt");

-- CreateIndex
CREATE INDEX "ClawPlay_userId_startedAt_idx" ON "ClawPlay"("userId", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "DollCatch_playId_key" ON "DollCatch"("playId");

-- CreateIndex
CREATE INDEX "DollCatch_userId_dollId_idx" ON "DollCatch"("userId", "dollId");

-- CreateIndex
CREATE INDEX "DollCatch_userId_caughtAt_idx" ON "DollCatch"("userId", "caughtAt");
