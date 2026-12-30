'use client';

import GoldStarCoin from '@/components/GoldStarCoin';
import { useI18n } from '@/components/I18nProvider';

export default function AppLoadingScreen({
  overlay = false,
}: {
  overlay?: boolean;
}) {
  const { dict } = useI18n();

  return (
    <div
      className={`app-loading-screen${overlay ? ' is-overlay' : ''}`}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="app-loading-coin">
        <GoldStarCoin />
      </div>
      <p className="app-loading-brand">{dict.common.appName}</p>
      <p className="app-loading-copy">{dict.common.openingApp}</p>
    </div>
  );
}
