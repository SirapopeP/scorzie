'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import NavIcon from '@/components/NavIcons';
import { getNavItems, isNavItemActive, type AppRole } from '@/lib/nav';
import { useI18n } from '@/components/I18nProvider';

export default function MobileBottomNav({
  role,
  pendingTradeCount = 0,
}: {
  role: AppRole;
  pendingTradeCount?: number;
}) {
  const pathname = usePathname();
  const { dict, t } = useI18n();
  const items = getNavItems(role, dict);

  if (pathname.startsWith('/minigame/') && pathname !== '/minigame/collection') {
    return null;
  }

  return (
    <nav className="app-bottom-nav" aria-label={dict.common.primaryNav}>
      {items.map((item) => {
        const active = isNavItemActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`app-bottom-nav-item${active ? ' is-active' : ''}`}
            aria-current={active ? 'page' : undefined}
          >
            <span className="app-bottom-nav-icon">
              <NavIcon name={item.icon} />
              {item.href === '/family' && pendingTradeCount > 0 ? (
                <span
                  className="nav-trade-badge"
                  aria-label={t(dict.family.pendingTradeBadge, { count: pendingTradeCount })}
                >
                  {pendingTradeCount}
                </span>
              ) : null}
            </span>
            <span>{item.shortLabel}</span>
          </Link>
        );
      })}
    </nav>
  );
}
