'use client';

import Link from 'next/link';
import type { DollCollectionSummary } from '@/lib/claw/types';
import { useI18n } from '@/components/I18nProvider';

export default function CollectionClient({ collection }: { collection: DollCollectionSummary }) {
  const { dict, t, locale, formatDateTime } = useI18n();

  return (
    <div className="minigame-collection-page">
      <div className="minigame-toolbar">
        <div>
          <h1>{dict.minigame.collectionTitle}</h1>
          <p className="text-muted">{dict.minigame.collectionSubtitle}</p>
        </div>
        <Link href="/minigame" className="btn btn-primary">
          {dict.minigame.backToMachine}
        </Link>
      </div>

      <div className="minigame-collection-summary">
        <div className="glass-panel">
          <strong>{collection.totalCaught}</strong>
          <span>{dict.minigame.totalCaught}</span>
        </div>
        <div className="glass-panel">
          <strong>
            {collection.uniqueOwned} / {collection.catalogSize}
          </strong>
          <span>{dict.minigame.uniqueCollected}</span>
        </div>
        <div className="glass-panel">
          <strong>{collection.rareCount}</strong>
          <span>{dict.minigame.rareCaught}</span>
        </div>
        <div className="glass-panel">
          <strong>{collection.superRareCount}</strong>
          <span>{dict.minigame.superRareCaught}</span>
        </div>
      </div>

      <div className="minigame-collection-grid">
        {collection.dolls.map((doll) => {
          const owned = doll.ownedCount > 0;
          const name = locale === 'th' ? doll.nameTh : doll.nameEn;
          const rarityLabel =
            doll.rarity === 'SUPER_RARE'
              ? dict.minigame.raritySuperRare
              : doll.rarity === 'RARE'
                ? dict.minigame.rarityRare
                : dict.minigame.rarityCommon;

          return (
            <article
              key={doll.dollId}
              className={`glass-panel minigame-collection-card${owned ? '' : ' is-locked'}`}
            >
              <div
                className="minigame-doll-preview"
                style={{ background: owned ? doll.color : '#6b7280' }}
                aria-hidden
              />
              <h2>{owned ? name : dict.minigame.lockedName}</h2>
              <span className={`minigame-rarity-pill rarity-${doll.rarity.toLowerCase()}`}>{rarityLabel}</span>
              {owned ? (
                <>
                  <p>{t(dict.minigame.ownedCount, { count: doll.ownedCount })}</p>
                  {doll.firstCaughtAt ? (
                    <p className="text-muted">
                      {t(dict.minigame.firstCaught, { datetime: formatDateTime(doll.firstCaughtAt) })}
                    </p>
                  ) : null}
                  {doll.lastCaughtAt ? (
                    <p className="text-muted">
                      {t(dict.minigame.lastCaught, { datetime: formatDateTime(doll.lastCaughtAt) })}
                    </p>
                  ) : null}
                </>
              ) : (
                <p className="text-muted">{dict.minigame.lockedHint}</p>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
