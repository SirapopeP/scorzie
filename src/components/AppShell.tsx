'use client';

import Link from 'next/link';
import LanguageToggle from '@/components/LanguageToggle';
import AccountMenu from '@/components/AccountMenu';
import MobileBottomNav from '@/components/MobileBottomNav';
import SmartPolling from '@/components/SmartPolling';
import { getDesktopNavItems, type AppRole } from '@/lib/nav';
import { useI18n } from '@/components/I18nProvider';

export default function AppShell({
  role,
  userId,
  name,
  bio,
  avatarConfig,
  pointsBalance,
  highlightOverview = false,
  pendingTradeCount = 0,
  children,
}: {
  role: AppRole;
  userId: string;
  name: string;
  bio: string | null;
  avatarConfig: string | null;
  pointsBalance: number;
  highlightOverview?: boolean;
  pendingTradeCount?: number;
  children: React.ReactNode;
}) {
  const { dict, t } = useI18n();
  const isParent = role === 'PARENT';
  const brand = isParent ? dict.common.appName : dict.common.childBrand;
  const brandColor = isParent ? 'var(--primary)' : 'var(--secondary)';
  const logoutClassName = isParent ? 'btn-secondary' : 'btn-outline';
  const navItems = getDesktopNavItems(role, dict);
  const greeting = isParent ? dict.common.welcome : dict.common.hi;

  return (
    <div className="app-shell">
      <SmartPolling />
      <header className="app-header app-header-desktop">
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <Link href="/" className="app-brand-link" style={{ color: brandColor }}>
            <h2 style={{ color: 'inherit', margin: 0 }}>{brand}</h2>
          </Link>
          <nav style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            {navItems.map((item) => {
              const isOverview = item.href === '/overview';
              const className = highlightOverview && isOverview ? 'btn btn-primary' : 'btn btn-outline';
              const showTradeBadge = item.href === '/family' && pendingTradeCount > 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={className}
                  style={{ padding: '0.5rem 1rem' }}
                >
                  {item.label}
                  {showTradeBadge ? (
                    <span className="nav-trade-badge" aria-label={t(dict.family.pendingTradeBadge, { count: pendingTradeCount })}>
                      {pendingTradeCount}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="app-header-desktop-actions">
          {isParent ? (
            <span className="app-header-desktop-points">
              {pointsBalance} {dict.common.pts}
            </span>
          ) : null}
          <LanguageToggle />
          <AccountMenu
            userId={userId}
            name={name}
            greeting={greeting}
            bio={bio}
            avatarConfig={avatarConfig}
            logoutClassName={logoutClassName}
            variant="desktop"
            role={role}
          />
        </div>
      </header>

      <header className="app-header-mobile">
        <Link href="/" className="app-header-mobile-brand" style={{ color: brandColor }}>
          {brand}
        </Link>
        <div className="app-header-mobile-actions">
          <span className="points-badge" aria-label={t(dict.common.pointsAria, { count: pointsBalance })}>
            {pointsBalance} {dict.common.pts}
          </span>
          <LanguageToggle compact />
          <AccountMenu
            userId={userId}
            name={name}
            greeting={greeting}
            bio={bio}
            avatarConfig={avatarConfig}
            logoutClassName={logoutClassName}
            variant="mobile"
            role={role}
          />
        </div>
      </header>

      <main className="container app-shell-main">{children}</main>
      <MobileBottomNav role={role} pendingTradeCount={pendingTradeCount} />
    </div>
  );
}
