import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { TEDDY_COLLECTION_ID } from './constants.ts';
import { DOLL_CATALOG } from './dolls.ts';

const PRE_PROPOSAL_MIGRATION = '20261230010000_reward_created_by';
const PROPOSAL_MIGRATION = '20261231010000_reward_proposal_status';
const CLAW_MIGRATION = '20261231020000_claw_multi_cabinet';
const FIT_LOCK_MIGRATION = '20270101010000_claw_fit_lock_theme';
const DOLL_TRADE_MIGRATION = '20270102010000_doll_trades';
const FAILED_PROPOSAL_CHECKSUM = '70c6b97e04a330fa7580a69ca3a73a4ab6ed103bcd160be6ef94a28f7c394b04';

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

function migrationChecksum(folder: string) {
  const sql = readFileSync(join(process.cwd(), 'prisma/migrations', folder, 'migration.sql'));
  return createHash('sha256').update(sql).digest('hex');
}

function migrationFolders(untilInclusive: string) {
  return readdirSync(join(process.cwd(), 'prisma/migrations'))
    .filter((entry) => entry !== 'migration_lock.toml')
    .filter((entry) => entry <= untilInclusive)
    .sort();
}

function applyMigrationsBeforeProposal(db: Database.Database) {
  const migrationsRoot = join(process.cwd(), 'prisma/migrations');
  for (const folder of migrationFolders(PRE_PROPOSAL_MIGRATION)) {
    db.exec(readFileSync(join(migrationsRoot, folder, 'migration.sql'), 'utf8'));
  }
}

function seedProdLikeFamily(db: Database.Database) {
  db.prepare(
    `INSERT INTO "User" ("id", "name", "role", "pin", "pointsBalance", "theme", "colorMode", "bio")
     VALUES ('parent-1', 'Mom', 'PARENT', '1234', 0, 'sky-cloud', 'SYSTEM', 'parent'),
            ('child-1', 'Kid', 'CHILD', NULL, 70, 'sky-cloud', 'SYSTEM', 'child')`,
  ).run();
  db.prepare(`INSERT INTO "Tag" ("id", "name", "type") VALUES ('tag-earn', 'Chores', 'EARN')`).run();
  db.prepare(
    `INSERT INTO "Category" ("id", "slug", "type", "name", "defaultPoints", "sortOrder", "isActive", "updatedAt")
     VALUES ('cat-reward', 'treats', 'REWARD', 'Treats', 20, 0, 1, CURRENT_TIMESTAMP)`,
  ).run();
  db.prepare(
    `INSERT INTO "Reward" ("id", "title", "pointsCost", "isActive", "proposedById", "timeMinutes", "createdById", "categoryId")
     VALUES ('legacy-shop', 'Movie night', 20, 1, NULL, 0, 'parent-1', 'cat-reward'),
            ('kid-proposal', 'New toy', 15, 0, 'child-1', 0, 'child-1', 'cat-reward')`,
  ).run();
  db.prepare(
    `INSERT INTO "Redemption" ("id", "rewardId", "userId", "status", "pointsCost")
     VALUES ('redeem-1', 'legacy-shop', 'child-1', 'APPROVED', 20)`,
  ).run();
  db.prepare(
    `INSERT INTO "Transaction" ("id", "userId", "createdById", "amount", "reason", "tagId")
     VALUES ('txn-1', 'child-1', 'parent-1', 80, 'Chores', 'tag-earn'),
            ('txn-2', 'child-1', 'child-1', -10, 'Claw machine play', NULL)`,
  ).run();
  db.prepare(
    `INSERT INTO "Mission" ("id", "title", "points", "frequency", "assignedUserId", "createdById", "categoryId", "updatedAt", "round")
     VALUES ('mission-1', 'Make bed', 5, 'DAILY', 'child-1', 'parent-1', NULL, CURRENT_TIMESTAMP, 1)`,
  ).run();
  db.prepare(
    `INSERT INTO "MissionSubmission" ("id", "missionId", "userId", "status", "dateKey", "awardedPoints", "round")
     VALUES ('submit-1', 'mission-1', 'child-1', 'APPROVED', '2026-12-30', 5, 1)`,
  ).run();
  db.prepare(
    `INSERT INTO "TimePool" ("id", "userId", "weekdayQuotaMinutes", "weekendQuotaMinutes", "poolDate", "remainingSeconds")
     VALUES ('pool-1', 'child-1', 120, 180, '2026-12-30', 3600)`,
  ).run();
  db.prepare(
    `INSERT INTO "PushSubscription" ("id", "userId", "endpoint", "p256dh", "auth", "locale")
     VALUES ('push-1', 'child-1', 'https://example.test/push', 'p256', 'auth', 'th')`,
  ).run();
  db.prepare(
    `INSERT INTO "ClawCabinet" ("id", "cycleId", "resetAt", "resetsAt")
     VALUES ('family', 'cycle-1', '2026-12-30T00:00:00.000Z', '2026-12-30T03:00:00.000Z')`,
  ).run();
  db.prepare(
    `INSERT INTO "ClawCabinetSlot" ("id", "cabinetId", "cycleId", "slotIndex", "dollId", "caught", "caughtAt", "caughtById")
     VALUES ('slot-1', 'family', 'cycle-1', 0, 'strawberry-pink', 1, '2026-12-30T01:00:00.000Z', 'child-1')`,
  ).run();
  db.prepare(
    `INSERT INTO "ClawPlay" ("id", "userId", "cabinetId", "cycleId", "status", "caughtSlotIndex", "caughtDollId", "finishedAt")
     VALUES ('play-1', 'child-1', 'family', 'cycle-1', 'FINISHED', 0, 'strawberry-pink', '2026-12-30T01:00:00.000Z')`,
  ).run();
  db.prepare(
    `INSERT INTO "DollCatch" ("id", "userId", "dollId", "playId")
     VALUES ('catch-1', 'child-1', 'strawberry-pink', 'play-1')`,
  ).run();
}

function recordAppliedMigrations(db: Database.Database) {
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
  const insertMigration = db.prepare(
    `INSERT INTO "_prisma_migrations"
      ("id", "checksum", "finished_at", "migration_name", "logs", "rolled_back_at", "started_at", "applied_steps_count")
     VALUES (?, ?, CURRENT_TIMESTAMP, ?, NULL, NULL, CURRENT_TIMESTAMP, 1)`,
  );
  for (const name of migrationFolders(PRE_PROPOSAL_MIGRATION)) {
    insertMigration.run(`${name}-id`, migrationChecksum(name), name);
  }
}

function simulateFailedProposalMigration(db: Database.Database) {
  db.exec('ALTER TABLE "Reward" ADD COLUMN "proposalRejected" BOOLEAN NOT NULL DEFAULT false');
  db.prepare(
    `INSERT INTO "_prisma_migrations"
      ("id", "checksum", "finished_at", "migration_name", "logs", "rolled_back_at", "started_at", "applied_steps_count")
     VALUES (?, ?, NULL, ?, ?, NULL, CURRENT_TIMESTAMP, 0)`,
  ).run(
    'failed-proposal-id',
    FAILED_PROPOSAL_CHECKSUM,
    PROPOSAL_MIGRATION,
    'Cannot add a column with non-constant default',
  );
}

function assertNoDrift(databaseUrl: string) {
  const status = spawnSync('npx', ['prisma', 'migrate', 'status'], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    encoding: 'utf8',
  });
  assert.equal(status.status, 0, `${status.stdout}\n${status.stderr}`);
  assert.match(`${status.stdout}\n${status.stderr}`, /Database schema is up to date/);

  const diff = spawnSync(
    'npx',
    ['prisma', 'migrate', 'diff', '--from-migrations', 'prisma/migrations', '--to-config-datasource'],
    {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: databaseUrl },
      encoding: 'utf8',
    },
  );
  assert.equal(diff.status, 0, `${diff.stdout}\n${diff.stderr}`);
  assert.match(diff.stdout, /No difference detected/);
}

function readFamilySnapshot(dbPath: string) {
  const db = new Database(dbPath, { readonly: true });
  const snapshot = {
    points: (db.prepare(`SELECT pointsBalance FROM "User" WHERE id = 'child-1'`).get() as { pointsBalance: number })
      .pointsBalance,
    rewards: db.prepare(`SELECT id, title, pointsCost FROM "Reward" ORDER BY id`).all(),
    catchRow: db.prepare(`SELECT dollId, playId FROM "DollCatch" WHERE id = 'catch-1'`).get(),
    play: db.prepare(`SELECT playCost, caughtDollId FROM "ClawPlay" WHERE id = 'play-1'`).get(),
    cabinet: db
      .prepare(`SELECT id, collectionId, playCost, isOpen, cycleId FROM "ClawCabinet" WHERE id = 'family'`)
      .get(),
    collection: db
      .prepare(`SELECT id, modelKind, sizeScale, rotX, rotY, rotZ FROM "DollCollection" WHERE id = ?`)
      .get(TEDDY_COLLECTION_ID),
    cabinetTheme: db
      .prepare(`SELECT bodyColor, accentColor FROM "ClawCabinet" WHERE id = 'family'`)
      .get(),
    variants: db.prepare(`SELECT id FROM "DollVariant" WHERE collectionId = ?`).all(TEDDY_COLLECTION_ID) as Array<{
      id: string;
    }>,
    tables: db
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name`)
      .all()
      .map((row) => (row as { name: string }).name),
    applied: db
      .prepare(
        `SELECT migration_name FROM "_prisma_migrations"
         WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL
         ORDER BY migration_name`,
      )
      .all()
      .map((row) => (row as { migration_name: string }).migration_name),
  };
  db.close();
  return snapshot;
}

describe('prod-like claw migration after failed proposal deploy', { concurrency: 1 }, () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'scorzie-prod-claw-'));

  after(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('recovers the failed proposal migration, keeps family data, and stays idempotent', () => {
    const dbDir = join(tempDir, 'prod');
    mkdirSync(dbDir, { recursive: true });
    const dbPath = join(dbDir, 'prod.db');
    const databaseUrl = `file:${dbPath}`;

    const db = new Database(dbPath);
    applyMigrationsBeforeProposal(db);
    recordAppliedMigrations(db);
    seedProdLikeFamily(db);
    simulateFailedProposalMigration(db);
    db.close();

    const first = runPrepareDb(databaseUrl);
    assert.match(first.stdout, /found failed 20261231010000_reward_proposal_status/);
    assert.match(first.stdout, /dropped column Reward.proposalRejected/);

    const migrated = readFamilySnapshot(dbPath);
    assert.equal(migrated.points, 70);
    assert.deepEqual(migrated.rewards, [
      { id: 'kid-proposal', title: 'New toy', pointsCost: 15 },
      { id: 'legacy-shop', title: 'Movie night', pointsCost: 20 },
    ]);
    assert.deepEqual(migrated.catchRow, { dollId: 'strawberry-pink', playId: 'play-1' });
    assert.deepEqual(migrated.play, { playCost: 10, caughtDollId: 'strawberry-pink' });
    assert.deepEqual(migrated.cabinet, {
      id: 'family',
      collectionId: TEDDY_COLLECTION_ID,
      playCost: 10,
      isOpen: 1,
      cycleId: 'cycle-1',
    });
    assert.deepEqual(migrated.collection, {
      id: TEDDY_COLLECTION_ID,
      modelKind: 'BUILTIN_TEDDY',
      sizeScale: 1,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
    });
    assert.deepEqual(migrated.cabinetTheme, { bodyColor: '#ff8fa3', accentColor: '#ffd166' });
    assert.equal(migrated.variants.length, DOLL_CATALOG.length);
    for (const doll of DOLL_CATALOG) {
      assert.equal(
        migrated.variants.some((variant) => variant.id === doll.id),
        true,
      );
    }
    assert.equal(migrated.tables.includes('DollCollection'), true);
    assert.equal(migrated.tables.includes('ClawCabinetLock'), true);
    assert.equal(migrated.tables.includes('DollTrade'), true);
    assert.equal(migrated.applied.includes(PROPOSAL_MIGRATION), true);
    assert.equal(migrated.applied.includes(CLAW_MIGRATION), true);
    assert.equal(migrated.applied.includes(FIT_LOCK_MIGRATION), true);
    assert.equal(migrated.applied.includes(DOLL_TRADE_MIGRATION), true);
    assertNoDrift(databaseUrl);

    const second = runPrepareDb(databaseUrl);
    assert.match(second.stdout, /no failed 20261231010000_reward_proposal_status record; skipping/);
    const afterSecond = readFamilySnapshot(dbPath);
    assert.deepEqual(afterSecond.rewards, migrated.rewards);
    assert.deepEqual(afterSecond.catchRow, migrated.catchRow);
    assert.equal(afterSecond.points, 70);
    assert.equal(afterSecond.variants.length, DOLL_CATALOG.length);
    assertNoDrift(databaseUrl);
  });
});
