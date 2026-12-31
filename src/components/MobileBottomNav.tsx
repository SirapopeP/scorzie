'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import NavIcon from '@/components/NavIcons';
import { getNavItems, isNavItemActive, type AppRole } from '@/lib/nav';
import { useI18n } from '@/components/I18nProvider';

export default function MobileBottomNav({ role }: { role: AppRole }) {
  const pathname = usePathname();
  const { dict } = useI18n();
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
            <NavIcon name={item.icon} />
            <span>{item.shortLabel}</span>
          </Link>
        );
      })}
    </nav>
  );
}
