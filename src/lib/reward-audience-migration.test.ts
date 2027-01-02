import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import Database from 'better-sqlite3';

const PRE_MIGRATION = '20270102010000_doll_trades';

function runPrepareDb(databaseUrl: string) {
  const result = spawnSync(process.execPath, ['scripts/prepare-db.mjs'], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    throw new Error(`prepare-db.mjs failed:\n${result.stdout}\n${result.stderr}`);
  }
  return result;
}

function migrateDiffScript(databaseUrl: string) {
  return spawnSync(
    'npx',
    ['prisma', 'migrate', 'diff', '--from-config-datasource', '--to-schema', 'prisma/schema.prisma', '--script'],
    {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: databaseUrl },
      encoding: 'utf8',
    },
  );
}

function migrateStatus(databaseUrl: string) {
  return spawnSync('npx', ['prisma', 'migrate', 'status'], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    encoding: 'utf8',
  });
}

function migrationChecksum(folder: string) {
  const sql = readFileSync(join(process.cwd(), 'prisma/migrations', folder, 'migration.sql'));
  return createHash('sha256').update(sql).digest('hex');
}

function assertSchemaInSync(databaseUrl: string) {
  const status = migrateStatus(databaseUrl);
  assert.equal(status.status, 0, `${status.stdout}\n${status.stderr}`);
  assert.match(`${status.stdout}\n${status.stderr}`, /Database schema is up to date/);

  const diff = migrateDiffScript(databaseUrl);
  assert.equal(diff.status, 0, `${diff.stdout}\n${diff.stderr}`);
  assert.equal(
    /(?:RewardAudienceMember|Reward_audience|Table "Reward")/.test(diff.stdout),
    false,
    `Reward audience drift detected:\n${diff.stdout}\n${diff.stderr}`,
  );
}

function applyMigrationsBeforeAudience(db: Database.Database) {
  const migrationsRoot = join(process.cwd(), 'prisma/migrations');
  const folders = readdirSync(migrationsRoot)
    .filter((entry) => entry !== 'migration_lock.toml')
    .filter((entry) => entry <= PRE_MIGRATION)
    .sort();

  for (const folder of folders) {
    db.exec(readFileSync(join(migrationsRoot, folder, 'migration.sql'), 'utf8'));
  }
}

function snapshot(dbPath: string) {
  const db = new Database(dbPath, { readonly: true });
  const columns = db
    .prepare('PRAGMA table_info("Reward")')
    .all()
    .map((row) => (row as { name: string }).name);
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
    .all()
    .map((row) => (row as { name: string }).name);
  const indexes = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'index'")
    .all()
    .map((row) => (row as { name: string }).name);
  const rows = db
    .prepare('SELECT id, title, audience FROM "Reward" ORDER BY id')
    .all() as Array<{ id: string; title: string; audience: string }>;
  const members = tables.includes('RewardAudienceMember')
    ? (db.prepare('SELECT rewardId, userId FROM "RewardAudienceMember"').all() as Array<{
        rewardId: string;
        userId: string;
      }>)
    : [];
  db.close();
  return { columns, tables, indexes, rows, members };
}

describe('reward audience migration', { concurrency: 1 }, () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'scorzie-reward-audience-'));

  after(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('applies cleanly on a fresh SQLite database', () => {
    const dbPath = join(tempDir, 'fresh.db');
    const databaseUrl = `file:${dbPath}`;
    runPrepareDb(databaseUrl);

    const migrated = snapshot(dbPath);
    assert.equal(migrated.columns.includes('audience'), true);
    assert.equal(migrated.tables.includes('RewardAudienceMember'), true);
    assert.equal(migrated.indexes.includes('RewardAudienceMember_userId_idx'), true);
    assertSchemaInSync(databaseUrl);
  });

  it('migrates a production-like SQLite database with existing coupons to EVERYONE', () => {
    const dbDir = join(tempDir, 'prod');
    mkdirSync(dbDir, { recursive: true });
    const dbPath = join(dbDir, 'prod.db');
    const databaseUrl = `file:${dbPath}`;

    const db = new Database(dbPath);
    applyMigrationsBeforeAudience(db);
    db.exec(`
      CREATE TABLE "_prisma_migrations" (
        "id" TEXT PRIMARY KEY NOT NULL,
        "checksum" TEXT NOT NULL,
        "finished_at" DATETIME,
        "migration_name" TEXT NOT NULL,
        "logs" TEXT,
        "rolled_back_at" DATETIME,
        "started_at" DATETIME NOT NULL DEFAULT current_timestamp,
        "applied_steps_count" INTEGER UNSIGNED NOT NULL DEFAULT 0
      );
    `);

    const applied = readdirSync(join(process.cwd(), 'prisma/migrations'))
      .filter((entry) => entry !== 'migration_lock.toml')
      .filter((entry) => entry <= PRE_MIGRATION)
      .sort();
    const insertMigration = db.prepare(
      `INSERT INTO "_prisma_migrations"
        ("id", "checksum", "finished_at", "migration_name", "logs", "rolled_back_at", "started_at", "applied_steps_count")
       VALUES (?, ?, CURRENT_TIMESTAMP, ?, NULL, NULL, CURRENT_TIMESTAMP, 1)`,
    );
    for (const name of applied) {
      insertMigration.run(`${name}-id`, migrationChecksum(name), name);
    }

    db.prepare(
      `INSERT INTO "User" ("id", "name", "role", "pointsBalance", "theme", "colorMode")
       VALUES ('parent-1', 'Mom', 'PARENT', 0, 'sky-cloud', 'SYSTEM'),
              ('child-1', 'Kid', 'CHILD', 20, 'sky-cloud', 'SYSTEM')`,
    ).run();
    db.prepare(
      `INSERT INTO "Reward" ("id", "title", "pointsCost", "isActive", "proposedById", "timeMinutes", "createdById", "proposalRejected", "createdAt")
       VALUES ('legacy-shop', 'Movie night', 20, 1, NULL, 0, 'parent-1', 0, CURRENT_TIMESTAMP),
              ('kid-proposal', 'New toy', 15, 0, 'child-1', 0, 'child-1', 0, CURRENT_TIMESTAMP)`,
    ).run();
    db.prepare(
      `INSERT INTO "Redemption" ("id", "rewardId", "userId", "status", "pointsCost")
       VALUES ('redeem-1', 'legacy-shop', 'child-1', 'APPROVED', 20)`,
    ).run();
    db.close();

    runPrepareDb(databaseUrl);
    const migrated = snapshot(dbPath);
    assert.deepEqual(migrated.rows, [
      { id: 'kid-proposal', title: 'New toy', audience: 'EVERYONE' },
      { id: 'legacy-shop', title: 'Movie night', audience: 'EVERYONE' },
    ]);
    assert.equal(migrated.members.length, 0);
    assert.equal(migrated.columns.includes('audience'), true);
    assertSchemaInSync(databaseUrl);

    runPrepareDb(databaseUrl);
    const afterSecond = snapshot(dbPath);
    assert.deepEqual(afterSecond.rows, migrated.rows);
    const dbAfter = new Database(dbPath, { readonly: true });
    const redemption = dbAfter.prepare('SELECT status, pointsCost FROM "Redemption" WHERE id = ?').get('redeem-1') as {
      status: string;
      pointsCost: number;
    };
    dbAfter.close();
    assert.equal(redemption.status, 'APPROVED');
    assert.equal(redemption.pointsCost, 20);
    assertSchemaInSync(databaseUrl);
  });
});
