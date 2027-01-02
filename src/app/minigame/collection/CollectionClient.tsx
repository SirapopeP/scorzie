'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { DollCollectionEntry, DollCollectionSummary } from '@/lib/claw/types';
import type { DollTradeView } from '@/lib/doll-trade';
import LazyDollPreview from '@/components/minigame/preview/LazyDollPreview';
import DollTradeBoard from '@/components/DollTradeBoard';
import { useI18n } from '@/components/I18nProvider';

export default function CollectionClient({
  collection,
  trades,
  currentUserId,
}: {
  collection: DollCollectionSummary;
  trades: DollTradeView[];
  currentUserId: string;
}) {
  const { dict, t, locale, formatDateTime } = useI18n();
  const [selected, setSelected] = useState<DollCollectionEntry | null>(null);
  const selectedGroup = selected
    ? collection.collections.find((group) => group.collection.id === selected.collectionId)
    : null;

  return (
    <div className="minigame-collection-page">
      <div className="minigame-toolbar">
        <div>
          <h1>{dict.minigame.collectionTitle}</h1>
          <p className="text-muted">{dict.minigame.collectionSubtitle}</p>
        </div>
        <Link href="/minigame" className="btn btn-primary">
          {dict.minigame.backToCabinets}
        </Link>
      </div>

      <DollTradeBoard trades={trades} currentUserId={currentUserId} />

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

      {collection.collections.map((group) => {
        const collectionName = locale === 'th' ? group.collection.nameTh : group.collection.nameEn;
        return (
          <section key={group.collection.id} className="minigame-collection-group">
            <div className="minigame-collection-group-head">
              <h2>{collectionName}</h2>
              <p className="text-muted">
                {t(dict.minigame.ownedOfCollection, {
                  owned: group.uniqueOwned,
                  total: group.catalogSize,
                })}
              </p>
            </div>
            <div className="minigame-collection-grid">
              {group.dolls.map((doll) => {
                const owned = doll.ownedCount > 0;
                const name = locale === 'th' ? doll.nameTh : doll.nameEn;
                const rarityLabel =
                  doll.rarity === 'SUPER_RARE'
                    ? dict.minigame.raritySuperRare
                    : doll.rarity === 'RARE'
                      ? dict.minigame.rarityRare
                      : dict.minigame.rarityCommon;

                return (
                  <button
                    type="button"
                    key={doll.dollId}
                    className={`glass-panel minigame-collection-card${owned ? '' : ' is-locked'}`}
                    onClick={() => setSelected(doll)}
                  >
                    <LazyDollPreview
                      collection={group.collection}
                      doll={doll.doll}
                      silhouette={!owned}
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
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}

      {selected && selectedGroup ? (
        <div className="minigame-modal-backdrop" role="dialog" aria-modal="true">
          <div className="glass-panel minigame-catch-modal">
            <LazyDollPreview
              collection={selectedGroup.collection}
              doll={selected.doll}
              silhouette={selected.ownedCount === 0}
              interactive
            />
            <h2>
              {selected.ownedCount > 0
                ? locale === 'th'
                  ? selected.nameTh
                  : selected.nameEn
                : dict.minigame.lockedName}
            </h2>
            <button type="button" className="btn btn-outline" onClick={() => setSelected(null)}>
              {dict.common.back}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
