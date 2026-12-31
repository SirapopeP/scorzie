import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import Database from 'better-sqlite3';

const TEDDY_COLLECTION_ID = 'teddy-bear';
const FAMILY_CABINET_ID = 'family';

const TEDDY_COLLIDER = JSON.stringify({
  shape: 'box',
  args: [0.8, 0.8, 0.8],
  visualScale: 0.035,
  visualOffset: [0, -0.4, 0],
  builtinTeddy: true,
});

const TEDDY_VARIANTS = [
  ['strawberry-pink', 'Strawberry Pink', 'ชมพูสตรอว์เบอร์รี', 'COMMON', 18, '#ffb3c6', 0.05, 0.72, null, null, 0],
  ['sky-blue', 'Sky Blue', 'ฟ้าท้องฟ้า', 'COMMON', 18, '#a1c4fd', 0.05, 0.72, null, null, 1],
  ['peach', 'Peach', 'พีช', 'COMMON', 18, '#fdc4b6', 0.05, 0.72, null, null, 2],
  ['mint-green', 'Mint Green', 'เขียวมินต์', 'COMMON', 18, '#b8f2d0', 0.05, 0.72, null, null, 3],
  ['lavender', 'Lavender', 'ลาเวนเดอร์', 'COMMON', 18, '#d7c4f3', 0.05, 0.72, null, null, 4],
  ['midnight-galaxy', 'Midnight Galaxy', 'กาแล็กซีเที่ยงคืน', 'RARE', 5, '#2b1b6b', 0.35, 0.28, '#6d4dff', 0.22, 5],
  ['emerald-crystal', 'Emerald Crystal', 'คริสตัลมรกต', 'RARE', 5, '#1fbf8a', 0.55, 0.18, '#7dffd2', 0.12, 6],
  ['rose-gold', 'Rose Gold', 'โรสโกลด์', 'RARE', 4, '#e0a090', 0.82, 0.22, null, null, 7],
  ['golden-star', 'Golden Star Bear', 'หมีดาวทอง', 'SUPER_RARE', 1.4, '#f5c542', 0.92, 0.16, '#ffe08a', 0.38, 8],
  ['aurora-prism', 'Aurora Prism', 'ปริซึมออโรรา', 'SUPER_RARE', 1, '#9ef0ff', 0.7, 0.12, '#ff8af0', 0.42, 9],
];

function sqlitePathFromUrl(connectionString) {
  return connectionString.replace(/^file:/, '');
}

const databaseUrl = process.env.DATABASE_URL || 'file:./dev.db';
const dbPath = resolve(sqlitePathFromUrl(databaseUrl));

if (!existsSync(dbPath)) {
  console.log('Skipping claw catalog seed; database file is missing.');
  process.exit(0);
}

const db = new Database(dbPath);
const tables = db
  .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
  .all()
  .map((row) => row.name);

if (!tables.includes('DollCollection') || !tables.includes('ClawCabinet')) {
  db.close();
  process.exit(0);
}

const now = new Date().toISOString();

db.prepare(`
  INSERT INTO DollCollection (
    id, slug, nameEn, nameTh, modelKind, modelExt, modelBytes, colliderJson, archived, createdAt, updatedAt
  )
  SELECT ?, ?, ?, ?, 'BUILTIN_TEDDY', 'fbx', 0, ?, 0, ?, ?
  WHERE NOT EXISTS (SELECT 1 FROM DollCollection WHERE id = ?)
`).run(
  TEDDY_COLLECTION_ID,
  TEDDY_COLLECTION_ID,
  'Teddy Bear',
  'หมีเท็ดดี้',
  TEDDY_COLLIDER,
  now,
  now,
  TEDDY_COLLECTION_ID,
);

const insertVariant = db.prepare(`
  INSERT INTO DollVariant (
    id, collectionId, variantKey, nameEn, nameTh, rarity, spawnWeight, color, metalness, roughness, emissive, emissiveIntensity, sortOrder
  )
  SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
  WHERE NOT EXISTS (SELECT 1 FROM DollVariant WHERE id = ?)
`);

for (const variant of TEDDY_VARIANTS) {
  insertVariant.run(variant[0], TEDDY_COLLECTION_ID, ...variant, variant[0]);
}

const cabinetColumns = db.prepare('PRAGMA table_info(ClawCabinet)').all().map((row) => row.name);
if (cabinetColumns.includes('collectionId')) {
  db.prepare(`
    INSERT INTO ClawCabinet (
      id, cycleId, resetAt, resetsAt, nameEn, nameTh, collectionId, playCost, isOpen, displayOrder, archived
    )
    SELECT ?, 'seed-family', ?, datetime(?, '+3 hours'), 'Teddy Cabinet', 'ตู้หมีเท็ดดี้', ?, 10, 1, 0, 0
    WHERE NOT EXISTS (SELECT 1 FROM ClawCabinet WHERE id = ?)
  `).run(FAMILY_CABINET_ID, now, now, TEDDY_COLLECTION_ID, FAMILY_CABINET_ID);

  db.prepare(`
    UPDATE ClawCabinet
    SET collectionId = COALESCE(NULLIF(collectionId, ''), ?),
        playCost = CASE WHEN playCost IS NULL OR playCost < 1 THEN 10 ELSE playCost END
    WHERE id = ?
  `).run(TEDDY_COLLECTION_ID, FAMILY_CABINET_ID);
}

if (tables.includes('ClawPlay')) {
  const playColumns = db.prepare('PRAGMA table_info(ClawPlay)').all().map((row) => row.name);
  if (playColumns.includes('playCost')) {
    db.prepare('UPDATE ClawPlay SET playCost = 10 WHERE playCost IS NULL OR playCost < 1').run();
  }
}

db.close();
console.log('Claw catalog seed complete.');
