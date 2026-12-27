'use client';

import type { CategoryOption } from '@/lib/category-types';
import { useI18n } from '@/components/I18nProvider';

export default function CategorySelect({
  id,
  categories,
  value,
  onChange,
}: {
  id: string;
  categories: CategoryOption[];
  value: string;
  onChange: (categoryId: string) => void;
}) {
  const { dict, categoryLabel } = useI18n();

  return (
    <div>
      <label htmlFor={id} style={{ display: 'block', marginBottom: '0.5rem' }}>
        {dict.missions.category}
      </label>
      <select
        id={id}
        className="input-field"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{dict.missions.noCategory}</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {categoryLabel(category)} ({category.defaultPoints} {dict.common.pts})
          </option>
        ))}
      </select>
    </div>
  );
}
