'use client';

import { useI18n } from '@/components/I18nProvider';
import type { CategoryLabelSource } from '@/lib/i18n/categories';

export default function CategoryBadge({
  category,
  name,
}: {
  category?: CategoryLabelSource | null;
  name?: string | null;
}) {
  const { categoryLabel } = useI18n();
  const label = category ? categoryLabel(category) : name;
  if (!label) return null;
  return <span className="category-tag">{label}</span>;
}
