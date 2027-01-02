-- Constant defaults only: SQLite ADD COLUMN cannot use non-constant defaults on tables with existing rows.
ALTER TABLE "DollCollection" ADD COLUMN "sizeScale" REAL NOT NULL DEFAULT 1;
ALTER TABLE "DollCollection" ADD COLUMN "rotX" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "DollCollection" ADD COLUMN "rotY" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "DollCollection" ADD COLUMN "rotZ" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "ClawCabinet" ADD COLUMN "bodyColor" TEXT NOT NULL DEFAULT '#ff8fa3';
ALTER TABLE "ClawCabinet" ADD COLUMN "accentColor" TEXT NOT NULL DEFAULT '#ffd166';

CREATE TABLE "ClawCabinetLock" (
    "cabinetId" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "heartbeatAt" DATETIME NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    CONSTRAINT "ClawCabinetLock_cabinetId_fkey" FOREIGN KEY ("cabinetId") REFERENCES "ClawCabinet" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ClawCabinetLock_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "ClawCabinetLock_userId_idx" ON "ClawCabinetLock"("userId");
CREATE INDEX "ClawCabinetLock_expiresAt_idx" ON "ClawCabinetLock"("expiresAt");
