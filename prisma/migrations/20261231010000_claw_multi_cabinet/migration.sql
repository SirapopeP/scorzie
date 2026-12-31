-- CreateTable
CREATE TABLE "DollCollection" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameTh" TEXT NOT NULL,
    "modelKind" TEXT NOT NULL,
    "modelExt" TEXT,
    "modelBytes" INTEGER NOT NULL DEFAULT 0,
    "colliderJson" TEXT,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "createdById" TEXT,
    CONSTRAINT "DollCollection_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DollVariant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "collectionId" TEXT NOT NULL,
    "variantKey" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameTh" TEXT NOT NULL,
    "rarity" TEXT NOT NULL,
    "spawnWeight" REAL NOT NULL,
    "color" TEXT NOT NULL,
    "metalness" REAL NOT NULL,
    "roughness" REAL NOT NULL,
    "emissive" TEXT,
    "emissiveIntensity" REAL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "DollVariant_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "DollCollection" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Built-in teddy collection keeps the original variant ids so existing catches stay valid.
INSERT INTO "DollCollection" (
    "id", "slug", "nameEn", "nameTh", "modelKind", "modelExt", "modelBytes", "colliderJson", "archived", "createdAt", "updatedAt"
)
SELECT
    'teddy-bear',
    'teddy-bear',
    'Teddy Bear',
    'หมีเท็ดดี้',
    'BUILTIN_TEDDY',
    'fbx',
    0,
    '{"shape":"box","args":[0.8,0.8,0.8],"visualScale":0.035,"visualOffset":[0,-0.4,0],"builtinTeddy":true}',
    false,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "DollCollection" WHERE "id" = 'teddy-bear');

INSERT INTO "DollVariant" ("id", "collectionId", "variantKey", "nameEn", "nameTh", "rarity", "spawnWeight", "color", "metalness", "roughness", "emissive", "emissiveIntensity", "sortOrder")
SELECT 'strawberry-pink', 'teddy-bear', 'strawberry-pink', 'Strawberry Pink', 'ชมพูสตรอว์เบอร์รี', 'COMMON', 18, '#ffb3c6', 0.05, 0.72, NULL, NULL, 0
WHERE NOT EXISTS (SELECT 1 FROM "DollVariant" WHERE "id" = 'strawberry-pink');

INSERT INTO "DollVariant" ("id", "collectionId", "variantKey", "nameEn", "nameTh", "rarity", "spawnWeight", "color", "metalness", "roughness", "emissive", "emissiveIntensity", "sortOrder")
SELECT 'sky-blue', 'teddy-bear', 'sky-blue', 'Sky Blue', 'ฟ้าท้องฟ้า', 'COMMON', 18, '#a1c4fd', 0.05, 0.72, NULL, NULL, 1
WHERE NOT EXISTS (SELECT 1 FROM "DollVariant" WHERE "id" = 'sky-blue');

INSERT INTO "DollVariant" ("id", "collectionId", "variantKey", "nameEn", "nameTh", "rarity", "spawnWeight", "color", "metalness", "roughness", "emissive", "emissiveIntensity", "sortOrder")
SELECT 'peach', 'teddy-bear', 'peach', 'Peach', 'พีช', 'COMMON', 18, '#fdc4b6', 0.05, 0.72, NULL, NULL, 2
WHERE NOT EXISTS (SELECT 1 FROM "DollVariant" WHERE "id" = 'peach');

INSERT INTO "DollVariant" ("id", "collectionId", "variantKey", "nameEn", "nameTh", "rarity", "spawnWeight", "color", "metalness", "roughness", "emissive", "emissiveIntensity", "sortOrder")
SELECT 'mint-green', 'teddy-bear', 'mint-green', 'Mint Green', 'เขียวมินต์', 'COMMON', 18, '#b8f2d0', 0.05, 0.72, NULL, NULL, 3
WHERE NOT EXISTS (SELECT 1 FROM "DollVariant" WHERE "id" = 'mint-green');

INSERT INTO "DollVariant" ("id", "collectionId", "variantKey", "nameEn", "nameTh", "rarity", "spawnWeight", "color", "metalness", "roughness", "emissive", "emissiveIntensity", "sortOrder")
SELECT 'lavender', 'teddy-bear', 'lavender', 'Lavender', 'ลาเวนเดอร์', 'COMMON', 18, '#d7c4f3', 0.05, 0.72, NULL, NULL, 4
WHERE NOT EXISTS (SELECT 1 FROM "DollVariant" WHERE "id" = 'lavender');

INSERT INTO "DollVariant" ("id", "collectionId", "variantKey", "nameEn", "nameTh", "rarity", "spawnWeight", "color", "metalness", "roughness", "emissive", "emissiveIntensity", "sortOrder")
SELECT 'midnight-galaxy', 'teddy-bear', 'midnight-galaxy', 'Midnight Galaxy', 'กาแล็กซีเที่ยงคืน', 'RARE', 5, '#2b1b6b', 0.35, 0.28, '#6d4dff', 0.22, 5
WHERE NOT EXISTS (SELECT 1 FROM "DollVariant" WHERE "id" = 'midnight-galaxy');

INSERT INTO "DollVariant" ("id", "collectionId", "variantKey", "nameEn", "nameTh", "rarity", "spawnWeight", "color", "metalness", "roughness", "emissive", "emissiveIntensity", "sortOrder")
SELECT 'emerald-crystal', 'teddy-bear', 'emerald-crystal', 'Emerald Crystal', 'คริสตัลมรกต', 'RARE', 5, '#1fbf8a', 0.55, 0.18, '#7dffd2', 0.12, 6
WHERE NOT EXISTS (SELECT 1 FROM "DollVariant" WHERE "id" = 'emerald-crystal');

INSERT INTO "DollVariant" ("id", "collectionId", "variantKey", "nameEn", "nameTh", "rarity", "spawnWeight", "color", "metalness", "roughness", "emissive", "emissiveIntensity", "sortOrder")
SELECT 'rose-gold', 'teddy-bear', 'rose-gold', 'Rose Gold', 'โรสโกลด์', 'RARE', 4, '#e0a090', 0.82, 0.22, NULL, NULL, 7
WHERE NOT EXISTS (SELECT 1 FROM "DollVariant" WHERE "id" = 'rose-gold');

INSERT INTO "DollVariant" ("id", "collectionId", "variantKey", "nameEn", "nameTh", "rarity", "spawnWeight", "color", "metalness", "roughness", "emissive", "emissiveIntensity", "sortOrder")
SELECT 'golden-star', 'teddy-bear', 'golden-star', 'Golden Star Bear', 'หมีดาวทอง', 'SUPER_RARE', 1.4, '#f5c542', 0.92, 0.16, '#ffe08a', 0.38, 8
WHERE NOT EXISTS (SELECT 1 FROM "DollVariant" WHERE "id" = 'golden-star');

INSERT INTO "DollVariant" ("id", "collectionId", "variantKey", "nameEn", "nameTh", "rarity", "spawnWeight", "color", "metalness", "roughness", "emissive", "emissiveIntensity", "sortOrder")
SELECT 'aurora-prism', 'teddy-bear', 'aurora-prism', 'Aurora Prism', 'ปริซึมออโรรา', 'SUPER_RARE', 1, '#9ef0ff', 0.7, 0.12, '#ff8af0', 0.42, 9
WHERE NOT EXISTS (SELECT 1 FROM "DollVariant" WHERE "id" = 'aurora-prism');

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ClawCabinet" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cycleId" TEXT NOT NULL,
    "resetAt" DATETIME NOT NULL,
    "resetsAt" DATETIME NOT NULL,
    "nameEn" TEXT NOT NULL DEFAULT 'Teddy Cabinet',
    "nameTh" TEXT NOT NULL DEFAULT 'ตู้หมีเท็ดดี้',
    "collectionId" TEXT NOT NULL DEFAULT 'teddy-bear',
    "playCost" INTEGER NOT NULL DEFAULT 10,
    "isOpen" BOOLEAN NOT NULL DEFAULT true,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "ClawCabinet_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "DollCollection" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_ClawCabinet" ("id", "cycleId", "resetAt", "resetsAt", "nameEn", "nameTh", "collectionId", "playCost", "isOpen", "displayOrder", "archived")
SELECT
    "id",
    "cycleId",
    "resetAt",
    "resetsAt",
    'Teddy Cabinet',
    'ตู้หมีเท็ดดี้',
    'teddy-bear',
    10,
    true,
    0,
    false
FROM "ClawCabinet";
DROP TABLE "ClawCabinet";
ALTER TABLE "new_ClawCabinet" RENAME TO "ClawCabinet";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- Preserve the original family cabinet as the first open cabinet.
INSERT INTO "ClawCabinet" (
    "id", "cycleId", "resetAt", "resetsAt", "nameEn", "nameTh", "collectionId", "playCost", "isOpen", "displayOrder", "archived"
)
SELECT
    'family',
    'migrated-family',
    CURRENT_TIMESTAMP,
    datetime(CURRENT_TIMESTAMP, '+3 hours'),
    'Teddy Cabinet',
    'ตู้หมีเท็ดดี้',
    'teddy-bear',
    10,
    true,
    0,
    false
WHERE NOT EXISTS (SELECT 1 FROM "ClawCabinet" WHERE "id" = 'family');

-- AlterTable
ALTER TABLE "ClawPlay" ADD COLUMN "playCost" INTEGER NOT NULL DEFAULT 10;

-- CreateIndex
CREATE UNIQUE INDEX "DollCollection_slug_key" ON "DollCollection"("slug");

-- CreateIndex
CREATE INDEX "DollCollection_archived_createdAt_idx" ON "DollCollection"("archived", "createdAt");

-- CreateIndex
CREATE INDEX "DollCollection_createdById_idx" ON "DollCollection"("createdById");

-- CreateIndex
CREATE UNIQUE INDEX "DollVariant_collectionId_variantKey_key" ON "DollVariant"("collectionId", "variantKey");

-- CreateIndex
CREATE INDEX "DollVariant_collectionId_sortOrder_idx" ON "DollVariant"("collectionId", "sortOrder");

-- CreateIndex
CREATE INDEX "ClawCabinet_archived_isOpen_displayOrder_idx" ON "ClawCabinet"("archived", "isOpen", "displayOrder");

-- CreateIndex
CREATE INDEX "ClawCabinet_collectionId_idx" ON "ClawCabinet"("collectionId");
