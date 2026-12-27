'use client';

import Link from 'next/link';
import ThemePicker from '@/components/ThemePicker';
import LanguageToggle from '@/components/LanguageToggle';
import MobileAccountMenu from '@/components/MobileAccountMenu';
import MobileBottomNav from '@/components/MobileBottomNav';
import SmartPolling from '@/components/SmartPolling';
import { logoutUser } from '@/lib/auth-actions';
import { getNavItems, type AppRole } from '@/lib/nav';
import { useI18n } from '@/components/I18nProvider';

export default function AppShell({
  role,
  name,
  pointsBalance,
  highlightOverview = false,
  children,
}: {
  role: AppRole;
  name: string;
  pointsBalance: number;
  highlightOverview?: boolean;
  children: React.ReactNode;
}) {
  const { dict, t } = useI18n();
  const isParent = role === 'PARENT';
  const brand = isParent ? dict.common.appName : dict.common.childBrand;
  const brandColor = isParent ? 'var(--primary)' : 'var(--secondary)';
  const logoutClassName = isParent ? 'btn-secondary' : 'btn-outline';
  const navItems = getNavItems(role, dict);

  return (
    <div className="app-shell">
      <SmartPolling />
      <header className="app-header app-header-desktop">
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <h2 style={{ color: brandColor, margin: 0 }}>{brand}</h2>
          <nav style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            {navItems.map((item) => {
              const isOverview = item.href === '/overview';
              const className = highlightOverview && isOverview ? 'btn btn-primary' : 'btn btn-outline';
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={className}
                  style={{ padding: '0.5rem 1rem' }}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          {isParent ? (
            <span>
              {t(dict.common.welcomeName, { name })} · {pointsBalance} {dict.common.pts}
            </span>
          ) : (
            <span>{t(dict.common.hiName, { name })}</span>
          )}
          <LanguageToggle />
          <ThemePicker />
          <form action={logoutUser}>
            <button type="submit" className={`btn ${logoutClassName}`} style={{ padding: '0.5rem 1rem' }}>
              {dict.common.logout}
            </button>
          </form>
        </div>
      </header>

      <header className="app-header-mobile">
        <h2 className="app-header-mobile-brand" style={{ color: brandColor }}>
          {brand}
        </h2>
        <div className="app-header-mobile-actions">
          <span className="points-badge" aria-label={t(dict.common.pointsAria, { count: pointsBalance })}>
            {pointsBalance} {dict.common.pts}
          </span>
          <LanguageToggle compact />
          <MobileAccountMenu
            name={name}
            greeting={isParent ? dict.common.welcome : dict.common.hi}
            logoutClassName={logoutClassName}
          />
        </div>
      </header>

      <main className="container app-shell-main">{children}</main>
      <MobileBottomNav role={role} />
    </div>
  );
}
