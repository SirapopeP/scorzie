import { existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { randomBytes, scryptSync } from 'node:crypto';
import Database from 'better-sqlite3';

const scriptDir = dirname(fileURLToPath(import.meta.url));

const INIT_MIGRATION = '20261226000000_init';
const REWARD_PROPOSAL_MIGRATION = '20261231010000_reward_proposal_status';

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

function listSqliteNames(db, type) {
  return db
    .prepare('SELECT name FROM sqlite_master WHERE type = ?')
    .all(type)
    .map((row) => row.name);
}

function rewardColumnNames(db) {
  return db
    .prepare('PRAGMA table_info("Reward")')
    .all()
    .map((row) => row.name);
}

function recoverFailedRewardProposalMigration(dbPath) {
  if (!existsSync(dbPath)) {
    console.log(
      'Reward proposal migration recovery: database file does not exist yet; skipping.',
    );
    return;
  }

  const db = new Database(dbPath);
  const tables = listSqliteNames(db, 'table');

  if (!tables.includes('_prisma_migrations')) {
    db.close();
    console.log(
      'Reward proposal migration recovery: _prisma_migrations is missing; skipping.',
    );
    return;
  }

  const failed = db
    .prepare(
      `SELECT id FROM "_prisma_migrations"
       WHERE migration_name = ?
         AND finished_at IS NULL
         AND rolled_back_at IS NULL`,
    )
    .get(REWARD_PROPOSAL_MIGRATION);

  if (!failed) {
    db.close();
    console.log(
      `Reward proposal migration recovery: no failed ${REWARD_PROPOSAL_MIGRATION} record; skipping.`,
    );
    return;
  }

  console.log(
    `Reward proposal migration recovery: found failed ${REWARD_PROPOSAL_MIGRATION}; undoing partial SQLite changes.`,
  );

  const rewardExists = tables.includes('Reward');
  const newRewardExists = tables.includes('new_Reward');

  db.exec('PRAGMA foreign_keys=OFF');

  if (!rewardExists && newRewardExists) {
    db.exec('ALTER TABLE "new_Reward" RENAME TO "Reward"');
    console.log(
      'Reward proposal migration recovery: restored Reward from leftover new_Reward so existing rows are kept.',
    );
  } else if (newRewardExists) {
    db.exec('DROP TABLE "new_Reward"');
    console.log('Reward proposal migration recovery: dropped leftover new_Reward table.');
  } else {
    console.log('Reward proposal migration recovery: no leftover new_Reward table.');
  }

  const tablesAfterRestore = listSqliteNames(db, 'table');
  if (!tablesAfterRestore.includes('Reward')) {
    db.close();
    console.error(
      'Reward proposal migration recovery: Reward table is missing; aborting to protect data.',
    );
    process.exit(1);
  }

  const indexes = listSqliteNames(db, 'index');
  if (indexes.includes('Reward_proposedById_idx')) {
    db.exec('DROP INDEX "Reward_proposedById_idx"');
    console.log('Reward proposal migration recovery: dropped index Reward_proposedById_idx.');
  } else {
    console.log(
      'Reward proposal migration recovery: index Reward_proposedById_idx is already absent.',
    );
  }

  const columns = rewardColumnNames(db);
  if (columns.includes('createdAt')) {
    db.exec('ALTER TABLE "Reward" DROP COLUMN "createdAt"');
    console.log('Reward proposal migration recovery: dropped column Reward.createdAt.');
  } else {
    console.log('Reward proposal migration recovery: column Reward.createdAt is already absent.');
  }

  const columnsAfterCreatedAt = rewardColumnNames(db);
  if (columnsAfterCreatedAt.includes('proposalRejected')) {
    db.exec('ALTER TABLE "Reward" DROP COLUMN "proposalRejected"');
    console.log('Reward proposal migration recovery: dropped column Reward.proposalRejected.');
  } else {
    console.log(
      'Reward proposal migration recovery: column Reward.proposalRejected is already absent.',
    );
  }

  const remainingRows = db.prepare('SELECT COUNT(*) AS count FROM "Reward"').get().count;
  db.exec('PRAGMA foreign_keys=ON');
  db.close();

  console.log(
    `Reward proposal migration recovery: Reward still has ${remainingRows} row(s). Marking ${REWARD_PROPOSAL_MIGRATION} as rolled back.`,
  );
  runPrisma(['migrate', 'resolve', '--rolled-back', REWARD_PROPOSAL_MIGRATION]);
  console.log('Reward proposal migration recovery complete.');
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

recoverFailedRewardProposalMigration(dbPath);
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
