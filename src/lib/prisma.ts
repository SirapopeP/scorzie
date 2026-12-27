import { existsSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import Database from 'better-sqlite3';

const SQLITE_BUSY_TIMEOUT_MS = 5000;

type PrismaGlobal = {
  prisma?: PrismaClient;
  prismaReady?: Promise<void>;
};

const globalForPrisma = globalThis as unknown as PrismaGlobal;

function sqlitePathFromUrl(connectionString: string): string {
  return connectionString.replace(/^file:/, '');
}

function applySqlitePragmas(db: Database.Database) {
  db.pragma('journal_mode = WAL');
  db.pragma(`busy_timeout = ${SQLITE_BUSY_TIMEOUT_MS}`);
  db.pragma('synchronous = FULL');
}

function applySqliteFilePragmas(dbPath: string) {
  if (!existsSync(dbPath)) return;

  const db = new Database(dbPath, { timeout: SQLITE_BUSY_TIMEOUT_MS });
  applySqlitePragmas(db);
  db.close();
}

async function configureSqliteConnection(client: PrismaClient) {
  await client.$queryRawUnsafe('PRAGMA journal_mode = WAL');
  await client.$queryRawUnsafe(`PRAGMA busy_timeout = ${SQLITE_BUSY_TIMEOUT_MS}`);
  await client.$queryRawUnsafe('PRAGMA synchronous = FULL');
}

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL || 'file:./dev.db';
  const dbPath = sqlitePathFromUrl(connectionString);
  applySqliteFilePragmas(dbPath);

  const adapter = new PrismaBetterSqlite3({
    url: dbPath,
    timeout: SQLITE_BUSY_TIMEOUT_MS,
  });

  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });
}

if (!globalForPrisma.prisma) {
  globalForPrisma.prisma = createPrismaClient();
  globalForPrisma.prismaReady = configureSqliteConnection(globalForPrisma.prisma);
}

export const prisma = globalForPrisma.prisma;
export const prismaReady = globalForPrisma.prismaReady ?? Promise.resolve();

export async function ensureSqliteReady(): Promise<void> {
  await prismaReady;
}
