'use client';

type PageTab<T extends string> = {
  id: T;
  label: string;
  count?: number;
  badge?: number;
};

export default function PageTabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel,
  pendingLabel,
}: {
  tabs: PageTab<T>[];
  value: T;
  onChange: (tab: T) => void;
  ariaLabel: string;
  pendingLabel?: string;
}) {
  if (tabs.length < 2) return null;

  return (
    <div className="page-tabs" role="tablist" aria-label={ariaLabel}>
      {tabs.map((tab) => {
        const selected = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            className={`page-tab${selected ? ' is-active' : ''}`}
            onClick={() => onChange(tab.id)}
          >
            <span>
              {typeof tab.count === 'number' ? `${tab.label} (${tab.count})` : tab.label}
            </span>
            {tab.badge && tab.badge > 0 ? (
              <span className="page-tab-badge" aria-label={pendingLabel}>
                {tab.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
