import type { Dictionary } from '@/lib/i18n/en';

export type AppRole = 'PARENT' | 'CHILD';

export type NavIconName = 'dashboard' | 'missions' | 'rewards' | 'family' | 'overview' | 'minigame';

export type NavItem = {
  href: string;
  label: string;
  shortLabel: string;
  icon: NavIconName;
  match: 'exact' | 'prefix';
};

export function getNavItems(role: AppRole, dict: Dictionary): NavItem[] {
  if (role === 'PARENT') {
    return [
      {
        href: '/parent',
        label: dict.nav.dashboard,
        shortLabel: dict.nav.dashboardShort,
        icon: 'dashboard',
        match: 'exact',
      },
      {
        href: '/parent/missions',
        label: dict.nav.missions,
        shortLabel: dict.nav.missionsShort,
        icon: 'missions',
        match: 'prefix',
      },
      {
        href: '/parent/rewards',
        label: dict.nav.rewards,
        shortLabel: dict.nav.rewardsShort,
        icon: 'rewards',
        match: 'prefix',
      },
      {
        href: '/family',
        label: dict.nav.family,
        shortLabel: dict.nav.familyShort,
        icon: 'family',
        match: 'prefix',
      },
      {
        href: '/overview',
        label: dict.nav.overview,
        shortLabel: dict.nav.overviewShort,
        icon: 'overview',
        match: 'prefix',
      },
    ];
  }

  return [
    {
      href: '/child',
      label: dict.nav.dashboard,
      shortLabel: dict.nav.dashboardShort,
      icon: 'dashboard',
      match: 'exact',
    },
    {
      href: '/child/missions',
      label: dict.nav.missions,
      shortLabel: dict.nav.missionsShort,
      icon: 'missions',
      match: 'prefix',
    },
    {
      href: '/child/rewards',
      label: dict.nav.rewards,
      shortLabel: dict.nav.rewardsShort,
      icon: 'rewards',
      match: 'prefix',
    },
    {
      href: '/family',
      label: dict.nav.family,
      shortLabel: dict.nav.familyShort,
      icon: 'family',
      match: 'prefix',
    },
    {
      href: '/overview',
      label: dict.nav.overview,
      shortLabel: dict.nav.overviewShort,
      icon: 'overview',
      match: 'prefix',
    },
    {
      href: '/minigame',
      label: dict.nav.minigame,
      shortLabel: dict.nav.minigameShort,
      icon: 'minigame',
      match: 'prefix',
    },
  ];
}

export function getDesktopNavItems(role: AppRole, dict: Dictionary): NavItem[] {
  const items = getNavItems(role, dict);
  if (role === 'CHILD') return items;
  if (items.some((item) => item.href === '/minigame')) return items;
  return [
    ...items,
    {
      href: '/minigame',
      label: dict.nav.minigame,
      shortLabel: dict.nav.minigameShort,
      icon: 'minigame',
      match: 'prefix',
    },
  ];
}

export function isNavItemActive(pathname: string, item: NavItem): boolean {
  if (item.match === 'exact') {
    return pathname === item.href;
  }

  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
