import { existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { randomBytes, scryptSync } from 'node:crypto';
import Database from 'better-sqlite3';

const scriptDir = dirname(fileURLToPath(import.meta.url));

const INIT_MIGRATION = '20261226000000_init';

function sqlitePathFromUrl(connectionString) {
  return connectionString.replace(/^file:/, '');
}

function runPrisma(args) {
  const result = spawnSync('npx', ['prisma', ...args], {
    stdio: 'inherit',
    env: process.env,
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function hashPin(pin) {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(pin, salt, 64);
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

function hashLegacyPins(dbPath) {
  if (!existsSync(dbPath)) return;

  const db = new Database(dbPath);
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
    .all()
    .map((row) => row.name);

  if (!tables.includes('User')) {
    db.close();
    return;
  }

  const users = db.prepare('SELECT id, pin FROM User WHERE pin IS NOT NULL').all();
  const update = db.prepare('UPDATE User SET pin = ? WHERE id = ?');

  for (const user of users) {
    if (typeof user.pin === 'string' && !user.pin.startsWith('scrypt$')) {
      update.run(hashPin(user.pin), user.id);
    }
  }

  db.close();
}

const databaseUrl = process.env.DATABASE_URL || 'file:./dev.db';
const dbPath = resolve(sqlitePathFromUrl(databaseUrl));
mkdirSync(dirname(dbPath), { recursive: true });

if (existsSync(dbPath)) {
  const db = new Database(dbPath);
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
    .all()
    .map((row) => row.name);
  db.close();

  if (tables.includes('User') && !tables.includes('_prisma_migrations')) {
    console.log(`Baselining existing SQLite database at ${dbPath}`);
    runPrisma(['migrate', 'resolve', '--applied', INIT_MIGRATION]);
  }
}

runPrisma(['migrate', 'deploy']);
hashLegacyPins(dbPath);

console.log('Seeding default mission and reward categories...');
const seedResult = spawnSync(process.execPath, [resolve(scriptDir, 'seed-categories.mjs')], {
  stdio: 'inherit',
  env: process.env,
});
if (seedResult.status !== 0) {
  process.exit(seedResult.status ?? 1);
}

console.log('Backfilling legacy awarded points...');
const backfillResult = spawnSync(process.execPath, [resolve(scriptDir, 'backfill-awarded-points.mjs')], {
  stdio: 'inherit',
  env: process.env,
});
if (backfillResult.status !== 0) {
  process.exit(backfillResult.status ?? 1);
}

console.log('Seeding claw machine catalog...');
const clawSeedResult = spawnSync(process.execPath, [resolve(scriptDir, 'seed-claw-catalog.mjs')], {
  stdio: 'inherit',
  env: process.env,
});
if (clawSeedResult.status !== 0) {
  process.exit(clawSeedResult.status ?? 1);
}

console.log('Backfilling legacy redemption points...');
const redemptionBackfillResult = spawnSync(
  process.execPath,
  [resolve(scriptDir, 'backfill-redemption-points.mjs')],
  {
    stdio: 'inherit',
    env: process.env,
  },
);
if (redemptionBackfillResult.status !== 0) {
  process.exit(redemptionBackfillResult.status ?? 1);
}
