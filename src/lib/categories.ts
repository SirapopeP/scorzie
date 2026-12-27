import { prisma } from './prisma';
import type { CategoryOption, CategoryType } from './category-types';
import { ensureDefaultCategoriesSeeded } from './seed-categories';

export type { CategoryOption, CategoryType };

export async function getActiveCategories(type: CategoryType): Promise<CategoryOption[]> {
  await ensureDefaultCategoriesSeeded();

  return prisma.category.findMany({
    where: { type, isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      slug: true,
      name: true,
      defaultPoints: true,
      isActive: true,
    },
  });
}

export async function resolveCategoryId(
  categoryId: string | null | undefined,
  type: CategoryType,
  currentCategoryId?: string | null,
) {
  const id = categoryId?.trim() || null;
  if (!id) return null;

  await ensureDefaultCategoriesSeeded();

  const category = await prisma.category.findUnique({
    where: { id },
    select: { id: true, type: true, isActive: true },
  });

  if (!category) {
    throw new Error('Category not found');
  }
  if (category.type !== type) {
    throw new Error(type === 'MISSION' ? 'Category must be a mission category' : 'Category must be a reward category');
  }
  if (!category.isActive && category.id !== currentCategoryId) {
    throw new Error('Category is not active');
  }

  return category.id;
}
