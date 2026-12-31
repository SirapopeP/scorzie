'use client';

import Link from 'next/link';
import type { CaughtDollResult } from '@/lib/claw/types';
import LazyDollPreview from '@/components/minigame/preview/LazyDollPreview';
import { useI18n } from '@/components/I18nProvider';

export default function CatchCelebration({
  caught,
  locale,
  onClose,
}: {
  caught: CaughtDollResult;
  locale: 'th' | 'en';
  onClose: () => void;
}) {
  const { dict } = useI18n();
  const name = locale === 'th' ? caught.nameTh : caught.nameEn;
  const rarityLabel =
    caught.rarity === 'SUPER_RARE'
      ? dict.minigame.raritySuperRare
      : caught.rarity === 'RARE'
        ? dict.minigame.rarityRare
        : dict.minigame.rarityCommon;

  return (
    <div className="minigame-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="catch-title">
      <div className="glass-panel minigame-catch-modal">
        <LazyDollPreview collection={caught.collection} doll={caught.doll} interactive />
        {caught.isNew ? <span className="minigame-new-badge">{dict.minigame.newBadge}</span> : null}
        <h2 id="catch-title">{dict.minigame.caughtTitle}</h2>
        <p className="minigame-catch-name">{name}</p>
        <span className={`minigame-rarity-pill rarity-${caught.rarity.toLowerCase()}`}>{rarityLabel}</span>
        <div className="minigame-catch-actions">
          <Link href="/minigame/collection" className="btn btn-primary">
            {dict.minigame.viewCollection}
          </Link>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            {dict.minigame.playAgain}
          </button>
        </div>
      </div>
    </div>
  );
}
