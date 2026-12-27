export default function CategoryBadge({ name }: { name?: string | null }) {
  if (!name) return null;
  return <span className="category-tag">{name}</span>;
}
