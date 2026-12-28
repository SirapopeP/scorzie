'use client';

import dynamic from 'next/dynamic';
import { useI18n } from '@/components/I18nProvider';

const ClawCanvas = dynamic(() => import('./ClawCanvas'), {
  ssr: false,
  loading: () => <MinigameLoadingFallback />,
});

function MinigameLoadingFallback() {
  const { dict } = useI18n();
  return (
    <div className="minigame-loading" role="status">
      <div className="minigame-loading-orb" />
      <p>{dict.minigame.loadingScene}</p>
    </div>
  );
}

export default function MinigameLoader() {
  return <ClawCanvas />;
}
