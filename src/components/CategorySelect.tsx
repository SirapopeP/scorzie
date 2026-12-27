'use client';

import type { CategoryOption } from '@/lib/category-types';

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
  return (
    <div>
      <label htmlFor={id} style={{ display: 'block', marginBottom: '0.5rem' }}>
        Category (Type)
      </label>
      <select
        id={id}
        className="input-field"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">No category</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name} ({category.defaultPoints} pts)
          </option>
        ))}
      </select>
    </div>
  );
}
