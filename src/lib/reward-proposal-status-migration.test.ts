import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import Database from 'better-sqlite3';

const PROPOSAL_MIGRATION = '20261231010000_reward_proposal_status';
const PRE_PROPOSAL_MIGRATION = '20261230010000_reward_created_by';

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

function assertRewardSchemaInSync(databaseUrl: string) {
  const status = migrateStatus(databaseUrl);
  assert.equal(status.status, 0, `${status.stdout}\n${status.stderr}`);
  assert.match(`${status.stdout}\n${status.stderr}`, /Database schema is up to date/);

  const diff = migrateDiffScript(databaseUrl);
  assert.equal(diff.status, 0, `${diff.stdout}\n${diff.stderr}`);
  assert.equal(
    /(?:CREATE TABLE "new_Reward"|Table "Reward"|Reward_)/.test(diff.stdout),
    false,
    `Reward drift detected:\n${diff.stdout}\n${diff.stderr}`,
  );
}

function applyMigrationsBeforeProposal(db: Database.Database) {
  const migrationsRoot = join(process.cwd(), 'prisma/migrations');
  const folders = readdirSync(migrationsRoot)
    .filter((entry) => entry !== 'migration_lock.toml')
    .filter((entry) => entry <= PRE_PROPOSAL_MIGRATION)
    .sort();

  for (const folder of folders) {
    db.exec(readFileSync(join(migrationsRoot, folder, 'migration.sql'), 'utf8'));
  }
}

function rewardSnapshot(dbPath: string) {
  const db = new Database(dbPath, { readonly: true });
  const columns = db
    .prepare('PRAGMA table_info("Reward")')
    .all()
    .map((row) => (row as { name: string }).name);
  const indexes = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'Reward'")
    .all()
    .map((row) => (row as { name: string }).name)
    .sort();
  const rows = db
    .prepare(
      'SELECT id, title, pointsCost, proposedById, createdById, proposalRejected, createdAt FROM "Reward" ORDER BY id',
    )
    .all() as Array<{
    id: string;
    title: string;
    pointsCost: number;
    proposedById: string | null;
    createdById: string | null;
    proposalRejected: number;
    createdAt: string;
  }>;
  const failed = db
    .prepare(
      `SELECT finished_at, rolled_back_at FROM "_prisma_migrations"
       WHERE migration_name = ?`,
    )
    .all(PROPOSAL_MIGRATION) as Array<{ finished_at: string | null; rolled_back_at: string | null }>;
  db.close();
  return { columns, indexes, rows, failed };
}

describe('reward proposal status migration', { concurrency: 1 }, () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'scorzie-reward-proposal-'));

  after(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('applies cleanly on a fresh SQLite database', () => {
    const dbPath = join(tempDir, 'fresh.db');
    const databaseUrl = `file:${dbPath}`;
    runPrepareDb(databaseUrl);

    const snapshot = rewardSnapshot(dbPath);
    assert.equal(snapshot.columns.includes('proposalRejected'), true);
    assert.equal(snapshot.columns.includes('createdAt'), true);
    assert.equal(snapshot.indexes.includes('Reward_proposedById_idx'), true);
    assert.equal(snapshot.indexes.includes('Reward_createdById_idx'), true);
    assert.equal(snapshot.failed.some((row) => row.finished_at && !row.rolled_back_at), true);

    assertRewardSchemaInSync(databaseUrl);
  });

  it('recovers a production-like failed migration and keeps Reward rows', () => {
    const dbDir = join(tempDir, 'prod');
    mkdirSync(dbDir, { recursive: true });
    const dbPath = join(dbDir, 'prod.db');
    const databaseUrl = `file:${dbPath}`;

    const db = new Database(dbPath);
    applyMigrationsBeforeProposal(db);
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
      .filter((entry) => entry <= PRE_PROPOSAL_MIGRATION)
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
       VALUES ('parent-1', 'Parent', 'PARENT', 0, 'sky-cloud', 'SYSTEM'),
              ('child-1', 'Child', 'CHILD', 10, 'sky-cloud', 'SYSTEM')`,
    ).run();
    db.prepare(
      `INSERT INTO "Reward" ("id", "title", "pointsCost", "isActive", "proposedById", "timeMinutes", "createdById")
       VALUES ('legacy-shop', 'Movie night', 20, 1, NULL, 0, 'parent-1'),
              ('kid-proposal', 'New toy', 15, 0, 'child-1', 0, 'child-1')`,
    ).run();
    db.exec('ALTER TABLE "Reward" ADD COLUMN "proposalRejected" BOOLEAN NOT NULL DEFAULT false');
    db.prepare(
      `INSERT INTO "_prisma_migrations"
        ("id", "checksum", "finished_at", "migration_name", "logs", "rolled_back_at", "started_at", "applied_steps_count")
       VALUES (?, ?, NULL, ?, ?, NULL, CURRENT_TIMESTAMP, 0)`,
    ).run(
      'failed-proposal-id',
      '70c6b97e04a330fa7580a69ca3a73a4ab6ed103bcd160be6ef94a28f7c394b04',
      PROPOSAL_MIGRATION,
      'Cannot add a column with non-constant default',
    );
    db.close();

    const first = runPrepareDb(databaseUrl);
    assert.match(first.stdout, /found failed 20261231010000_reward_proposal_status/);
    assert.match(first.stdout, /dropped column Reward.proposalRejected/);

    const recovered = rewardSnapshot(dbPath);
    assert.deepEqual(
      recovered.rows.map((row) => ({
        id: row.id,
        title: row.title,
        pointsCost: row.pointsCost,
        proposedById: row.proposedById,
        createdById: row.createdById,
        proposalRejected: row.proposalRejected,
      })),
      [
        {
          id: 'kid-proposal',
          title: 'New toy',
          pointsCost: 15,
          proposedById: 'child-1',
          createdById: 'child-1',
          proposalRejected: 0,
        },
        {
          id: 'legacy-shop',
          title: 'Movie night',
          pointsCost: 20,
          proposedById: null,
          createdById: 'parent-1',
          proposalRejected: 0,
        },
      ],
    );
    assert.equal(recovered.rows.every((row) => Boolean(row.createdAt)), true);
    assert.equal(recovered.columns.includes('proposalRejected'), true);
    assert.equal(recovered.columns.includes('createdAt'), true);
    assert.equal(recovered.indexes.includes('Reward_proposedById_idx'), true);
    assert.equal(
      recovered.failed.some((row) => row.finished_at && !row.rolled_back_at),
      true,
    );

    assertRewardSchemaInSync(databaseUrl);

    const second = runPrepareDb(databaseUrl);
    assert.match(second.stdout, /no failed 20261231010000_reward_proposal_status record; skipping/);
    const afterSecond = rewardSnapshot(dbPath);
    assert.equal(afterSecond.rows.length, 2);
    assert.deepEqual(
      afterSecond.rows.map((row) => row.id),
      recovered.rows.map((row) => row.id),
    );
  });
});
