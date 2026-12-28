import type { NavIconName } from '@/lib/nav';

const ICON_PROPS = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

export default function NavIcon({ name }: { name: NavIconName }) {
  switch (name) {
    case 'dashboard':
      return (
        <svg {...ICON_PROPS}>
          <path d="M4 10.5 12 4l8 6.5" />
          <path d="M6.5 9.8V20h11V9.8" />
        </svg>
      );
    case 'missions':
      return (
        <svg {...ICON_PROPS}>
          <path d="M9 6h11" />
          <path d="M9 12h11" />
          <path d="M9 18h11" />
          <path d="M4.5 6.2 5.7 7.4 8 5" />
          <path d="M4.5 12.2 5.7 13.4 8 11" />
          <path d="M4.5 18.2 5.7 19.4 8 17" />
        </svg>
      );
    case 'rewards':
      return (
        <svg {...ICON_PROPS}>
          <rect x="4" y="10" width="16" height="10" rx="2" />
          <path d="M12 10v10" />
          <path d="M4 14h16" />
          <path d="M12 10c0-2.4-1.6-4-3.4-4S6 8 8.2 10" />
          <path d="M12 10c0-2.4 1.6-4 3.4-4S18 8 15.8 10" />
        </svg>
      );
    case 'family':
      return (
        <svg {...ICON_PROPS}>
          <circle cx="9" cy="8" r="2.4" />
          <circle cx="16" cy="9" r="2" />
          <path d="M4.5 18.5c.4-2.8 2.4-4.3 4.5-4.3s4.1 1.5 4.5 4.3" />
          <path d="M13.2 14.6c1.5-.4 3.3.3 4.3 2.4" />
        </svg>
      );
    case 'overview':
      return (
        <svg {...ICON_PROPS}>
          <path d="M4 19h16" />
          <path d="M7 16V10" />
          <path d="M12 16V6" />
          <path d="M17 16v-4" />
        </svg>
      );
    case 'minigame':
      return (
        <svg {...ICON_PROPS}>
          <rect x="5" y="3.5" width="14" height="17" rx="2.2" />
          <path d="M8 8h8" />
          <path d="M12 8v4.2" />
          <path d="M9.2 14.2c.6 1.6 1.6 2.4 2.8 2.4s2.2-.8 2.8-2.4" />
          <circle cx="12" cy="13.2" r="1.1" />
        </svg>
      );
  }
}
