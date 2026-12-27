'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import NavIcon from '@/components/NavIcons';
import { getNavItems, isNavItemActive, type AppRole } from '@/lib/nav';

export default function MobileBottomNav({ role }: { role: AppRole }) {
  const pathname = usePathname();
  const items = getNavItems(role);

  return (
    <nav className="app-bottom-nav" aria-label="Primary">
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
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
