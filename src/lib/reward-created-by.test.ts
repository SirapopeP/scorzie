import assert from 'node:assert/strict';
import { readdirSync, readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import Database from 'better-sqlite3';

const NEW_MIGRATION = '20261230010000_reward_created_by';

function applySqlMigrations(db: Database.Database, includeNew: boolean) {
  const migrationsRoot = join(process.cwd(), 'prisma/migrations');
  const folders = readdirSync(migrationsRoot)
    .filter((entry) => entry !== 'migration_lock.toml')
    .filter((entry) => includeNew || entry !== NEW_MIGRATION)
    .sort();

  for (const folder of folders) {
    const sql = readFileSync(join(migrationsRoot, folder, 'migration.sql'), 'utf8');
    db.exec(sql);
  }
}

describe('reward createdBy migration', { concurrency: 1 }, () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'scorzie-reward-created-by-'));
  const dbPath = join(tempDir, 'test.db');

  after(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('adds createdById on an existing SQLite database and backfills kid proposals', () => {
    const db = new Database(dbPath);
    applySqlMigrations(db, false);
    db.prepare(
      `INSERT INTO "User" ("id", "name", "role", "pointsBalance", "theme", "colorMode")
       VALUES ('parent-1', 'Parent', 'PARENT', 0, 'sky-cloud', 'SYSTEM'),
              ('child-1', 'Child', 'CHILD', 0, 'sky-cloud', 'SYSTEM')`,
    ).run();
    db.prepare(
      `INSERT INTO "Reward" ("id", "title", "pointsCost", "isActive", "proposedById", "timeMinutes")
       VALUES ('legacy-shop', 'Movie night', 20, 1, NULL, 0),
              ('kid-proposal', 'New toy', 15, 0, 'child-1', 0)`,
    ).run();

    const migrationSql = readFileSync(
      join(process.cwd(), 'prisma/migrations', NEW_MIGRATION, 'migration.sql'),
      'utf8',
    );
    db.exec(migrationSql);

    const columns = db.prepare('PRAGMA table_info("Reward")').all() as Array<{ name: string }>;
    const rows = db
      .prepare('SELECT id, createdById, proposedById FROM "Reward" ORDER BY id')
      .all() as Array<{ id: string; createdById: string | null; proposedById: string | null }>;
    const indexes = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index'")
      .all()
      .map((row) => (row as { name: string }).name);
    db.close();

    assert.equal(columns.some((column) => column.name === 'createdById'), true);
    assert.equal(indexes.includes('Reward_createdById_idx'), true);
    assert.deepEqual(rows, [
      { id: 'kid-proposal', createdById: 'child-1', proposedById: 'child-1' },
      { id: 'legacy-shop', createdById: null, proposedById: null },
    ]);
  });
});
