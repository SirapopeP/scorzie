import defaultCategories from '../../prisma/default-categories.json';
import { prisma } from './prisma';
import type { CategoryType } from './category-types';

export type { CategoryType };

export type DefaultCategorySeed = {
  slug: string;
  type: CategoryType;
  name: string;
  defaultPoints: number;
  sortOrder: number;
};

export const DEFAULT_CATEGORIES = defaultCategories as DefaultCategorySeed[];

let seedPromise: Promise<void> | null = null;

export async function seedDefaultCategories() {
  for (const category of DEFAULT_CATEGORIES) {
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

export async function ensureDefaultCategoriesSeeded() {
  if (!seedPromise) {
    seedPromise = seedDefaultCategories().catch((error) => {
      seedPromise = null;
      throw error;
    });
  }

  await seedPromise;
}
