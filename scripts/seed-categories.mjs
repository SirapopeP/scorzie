import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const categories = JSON.parse(
  readFileSync(resolve(scriptDir, '../prisma/default-categories.json'), 'utf8'),
);

function sqlitePathFromUrl(connectionString) {
  return connectionString.replace(/^file:/, '');
}

const connectionString = process.env.DATABASE_URL || 'file:./dev.db';
const adapter = new PrismaBetterSqlite3({ url: sqlitePathFromUrl(connectionString) });
const prisma = new PrismaClient({ adapter });

async function seedDefaultCategories() {
  for (const category of categories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: {
        slug: category.slug,
        type: category.type,
        name: category.name,
        defaultPoints: category.defaultPoints,
        sortOrder: category.sortOrder,
        isActive: true,
      },
    });
  }
}

try {
  await seedDefaultCategories();
  console.log(`Seeded ${categories.length} default categories (existing rows left unchanged).`);
} finally {
  await prisma.$disconnect();
}
