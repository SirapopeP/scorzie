export type AppRole = 'PARENT' | 'CHILD';

export type NavIconName = 'dashboard' | 'missions' | 'rewards' | 'family' | 'overview';

export type NavItem = {
  href: string;
  label: string;
  icon: NavIconName;
  match: 'exact' | 'prefix';
};

export function getNavItems(role: AppRole): NavItem[] {
  if (role === 'PARENT') {
    return [
      { href: '/parent', label: 'Dashboard', icon: 'dashboard', match: 'exact' },
      { href: '/parent/missions', label: 'Missions', icon: 'missions', match: 'prefix' },
      { href: '/parent/rewards', label: 'Rewards', icon: 'rewards', match: 'prefix' },
      { href: '/parent/family', label: 'Family', icon: 'family', match: 'prefix' },
      { href: '/overview', label: 'Overview', icon: 'overview', match: 'prefix' },
    ];
  }

  return [
    { href: '/child', label: 'Dashboard', icon: 'dashboard', match: 'exact' },
    { href: '/child/missions', label: 'Create Missions', icon: 'missions', match: 'prefix' },
    { href: '/overview', label: 'Overview', icon: 'overview', match: 'prefix' },
  ];
}

export function isNavItemActive(pathname: string, item: NavItem): boolean {
  if (item.match === 'exact') {
    return pathname === item.href;
  }

  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
