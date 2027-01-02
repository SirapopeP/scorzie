import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { TEDDY_COLLECTION_ID } from './constants.ts';
import { DOLL_CATALOG } from './dolls.ts';

const NEW_MIGRATION = '20261231020000_claw_multi_cabinet';

function applySqlMigrations(dbPath: string, untilExclusive?: string) {
  const db = new Database(dbPath);
  const migrationsDir = join(process.cwd(), 'prisma/migrations');
  const folders = readdirSync(migrationsDir)
    .filter((name) => name !== 'migration_lock.toml')
    .sort();

  db.exec(`
    CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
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

  for (const folder of folders) {
    if (untilExclusive && folder >= untilExclusive) break;
    const sql = readFileSync(join(migrationsDir, folder, 'migration.sql'), 'utf8');
    db.exec(sql);
    db.prepare(
      `INSERT INTO _prisma_migrations (id, checksum, finished_at, migration_name, applied_steps_count)
       VALUES (?, 'test', CURRENT_TIMESTAMP, ?, 1)`,
    ).run(folder, folder);
  }

  db.close();
}

describe('claw multi-cabinet migration', { concurrency: 1 }, () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'scorzie-claw-migrate-'));
  const dbPath = join(tempDir, 'legacy.db');
  const databaseUrl = `file:${dbPath}`;

  after(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('migrates the original cabinet, teddy catalog, catches, and points', () => {
    applySqlMigrations(dbPath, NEW_MIGRATION);

    const legacy = new Database(dbPath);
    legacy
      .prepare(`INSERT INTO User (id, name, role, pointsBalance) VALUES ('child-1', 'Kid', 'CHILD', 70)`)
      .run();
    legacy
      .prepare(
        `INSERT INTO ClawCabinet (id, cycleId, resetAt, resetsAt) VALUES ('family', 'cycle-1', '2026-12-30T00:00:00.000Z', '2026-12-30T03:00:00.000Z')`,
      )
      .run();
    legacy
      .prepare(
        `INSERT INTO ClawPlay (id, userId, cabinetId, cycleId, status, caughtSlotIndex, caughtDollId)
         VALUES ('play-1', 'child-1', 'family', 'cycle-1', 'FINISHED', 0, 'strawberry-pink')`,
      )
      .run();
    legacy
      .prepare(`INSERT INTO DollCatch (id, userId, dollId, playId) VALUES ('catch-1', 'child-1', 'strawberry-pink', 'play-1')`)
      .run();
    legacy.close();

    const migrate = spawnSync('npx', ['prisma', 'migrate', 'deploy'], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: databaseUrl },
      encoding: 'utf8',
    });
    if (migrate.status !== 0) {
      throw new Error(`prisma migrate deploy failed:\n${migrate.stdout}\n${migrate.stderr}`);
    }

    const migrated = new Database(dbPath, { readonly: true });
    const collection = migrated
      .prepare(`SELECT id, modelKind, sizeScale FROM DollCollection WHERE id = ?`)
      .get(TEDDY_COLLECTION_ID) as { id: string; modelKind: string; sizeScale: number };
    assert.equal(collection.id, TEDDY_COLLECTION_ID);
    assert.equal(collection.modelKind, 'BUILTIN_TEDDY');
    assert.equal(collection.sizeScale, 1);
    const lockTable = migrated
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'ClawCabinetLock'`)
      .get() as { name: string } | undefined;
    assert.equal(lockTable?.name, 'ClawCabinetLock');

    const variants = migrated
      .prepare(`SELECT id FROM DollVariant WHERE collectionId = ?`)
      .all(TEDDY_COLLECTION_ID) as Array<{ id: string }>;
    assert.equal(variants.length, DOLL_CATALOG.length);
    for (const doll of DOLL_CATALOG) {
      assert.equal(
        variants.some((variant) => variant.id === doll.id),
        true,
      );
    }

    const cabinet = migrated
      .prepare(`SELECT id, collectionId, playCost, isOpen, cycleId FROM ClawCabinet WHERE id = 'family'`)
      .get() as {
      id: string;
      collectionId: string;
      playCost: number;
      isOpen: number;
      cycleId: string;
    };
    assert.equal(cabinet.collectionId, TEDDY_COLLECTION_ID);
    assert.equal(cabinet.playCost, 10);
    assert.equal(Boolean(cabinet.isOpen), true);
    assert.equal(cabinet.cycleId, 'cycle-1');

    const play = migrated.prepare(`SELECT playCost, caughtDollId FROM ClawPlay WHERE id = 'play-1'`).get() as {
      playCost: number;
      caughtDollId: string;
    };
    assert.equal(play.playCost, 10);
    assert.equal(play.caughtDollId, 'strawberry-pink');

    const catchRow = migrated.prepare(`SELECT dollId FROM DollCatch WHERE id = 'catch-1'`).get() as { dollId: string };
    assert.equal(catchRow.dollId, 'strawberry-pink');

    const user = migrated.prepare(`SELECT pointsBalance FROM User WHERE id = 'child-1'`).get() as {
      pointsBalance: number;
    };
    assert.equal(user.pointsBalance, 70);
    migrated.close();

    const seed = spawnSync(process.execPath, ['scripts/seed-claw-catalog.mjs'], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: databaseUrl },
      encoding: 'utf8',
    });
    assert.equal(seed.status, 0, seed.stderr);
  });
});
