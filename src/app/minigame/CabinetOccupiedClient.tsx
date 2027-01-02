'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { getCabinetLock } from '@/lib/claw-actions';
import { useI18n } from '@/components/I18nProvider';

export default function CabinetOccupiedClient({
  cabinetId,
  occupantName,
}: {
  cabinetId: string;
  occupantName: string;
}) {
  const { dict, t } = useI18n();
  const router = useRouter();

  useEffect(() => {
    const timer = window.setInterval(() => {
      void getCabinetLock(cabinetId).then((lock) => {
        if (!lock || lock.heldByYou) {
          router.refresh();
        }
      });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [cabinetId, router]);

  return (
    <div className="minigame-collection-page">
      <div className="glass-panel minigame-occupied-panel" data-testid="cabinet-occupied">
        <h1>{dict.minigame.cabinetBusyTitle}</h1>
        <p>{t(dict.minigame.playingBy, { name: occupantName })}</p>
        <p className="text-muted">{dict.minigame.cabinetBusyHint}</p>
        <Link href="/minigame" className="btn btn-primary">
          {dict.minigame.backToCabinets}
        </Link>
      </div>
    </div>
  );
}
