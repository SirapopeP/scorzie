'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { getOpenClawCabinets } from '@/lib/claw-actions';
import { formatClawCountdown, remainingUntilReset } from '@/lib/claw/countdown';
import type { ClawCabinetCard } from '@/lib/claw/types';
import LazyDollPreview from '@/components/minigame/preview/LazyDollPreview';
import { useI18n } from '@/components/I18nProvider';

export default function CabinetSelectClient({
  cabinets,
  pointsBalance,
}: {
  cabinets: ClawCabinetCard[];
  pointsBalance: number;
}) {
  const { dict, t, locale } = useI18n();
  const [now, setNow] = useState(() => Date.now());
  const [cards, setCards] = useState(cabinets);
  const [cardsSource, setCardsSource] = useState(cabinets);

  if (cabinets !== cardsSource) {
    setCardsSource(cabinets);
    setCards(cabinets);
  }

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void getOpenClawCabinets().then(setCards).catch(() => undefined);
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  const countdownLabels = useMemo(
    () => ({
      hours: dict.minigame.hoursShort,
      minutes: dict.minigame.minutesShort,
      seconds: dict.minigame.secondsShort,
      soon: dict.minigame.resetSoon,
    }),
    [dict.minigame.hoursShort, dict.minigame.minutesShort, dict.minigame.resetSoon, dict.minigame.secondsShort],
  );

  return (
    <div className="minigame-collection-page">
      <div className="minigame-toolbar">
        <div>
          <h1>{dict.minigame.selectTitle}</h1>
          <p className="text-muted">{dict.minigame.selectSubtitle}</p>
        </div>
        <div className="minigame-toolbar-actions">
          <div className="minigame-chip">
            {pointsBalance} {dict.common.pts}
          </div>
          <Link href="/minigame/collection" className="btn btn-outline">
            {dict.minigame.collection}
          </Link>
        </div>
      </div>

      {cards.length === 0 ? (
        <div className="glass-panel" style={{ padding: '1.25rem' }}>
          <p>{dict.minigame.noOpenCabinets}</p>
        </div>
      ) : (
        <div className="minigame-cabinet-grid">
          {cards.map((cabinet) => {
            const name = locale === 'th' ? cabinet.nameTh : cabinet.nameEn;
            const dollName = locale === 'th' ? cabinet.collection.nameTh : cabinet.collection.nameEn;
            const countdown = formatClawCountdown(remainingUntilReset(cabinet.resetsAt, now), countdownLabels);
            const occupied = Boolean(cabinet.occupiedByName);
            const body = (
              <>
                <LazyDollPreview collection={cabinet.collection} doll={cabinet.previewDoll} />
                <h2>{name}</h2>
                <p className="text-muted">{dollName}</p>
                <div className="minigame-cabinet-meta">
                  <span>{t(dict.minigame.playCost, { cost: cabinet.playCost })}</span>
                  <span>{t(dict.minigame.dollsLeft, { count: cabinet.remainingCount })}</span>
                  <span suppressHydrationWarning>{t(dict.minigame.resetsIn, { time: countdown })}</span>
                  <span>
                    {t(dict.minigame.ownedOfCollection, {
                      owned: cabinet.ownedUnique,
                      total: cabinet.catalogSize,
                    })}
                  </span>
                  {occupied ? (
                    <strong data-testid={`cabinet-busy-${cabinet.id}`}>
                      {t(dict.minigame.playingBy, { name: cabinet.occupiedByName ?? '' })}
                    </strong>
                  ) : cabinet.occupiedByYou ? (
                    <span>{dict.minigame.playingByYou}</span>
                  ) : null}
                </div>
              </>
            );

            if (occupied) {
              return (
                <div
                  key={cabinet.id}
                  className="glass-panel minigame-cabinet-card is-occupied"
                  data-testid={`cabinet-card-${cabinet.id}`}
                  style={{ borderColor: cabinet.bodyColor, boxShadow: `inset 0 0 0 3px ${cabinet.accentColor}` }}
                >
                  {body}
                </div>
              );
            }

            return (
              <Link
                key={cabinet.id}
                href={`/minigame/${cabinet.id}`}
                className="glass-panel minigame-cabinet-card"
                data-testid={`cabinet-card-${cabinet.id}`}
                style={{ borderColor: cabinet.bodyColor, boxShadow: `inset 0 0 0 3px ${cabinet.accentColor}` }}
              >
                {body}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
