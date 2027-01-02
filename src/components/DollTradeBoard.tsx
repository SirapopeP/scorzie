'use client';

import { useState } from 'react';
import { acceptDollTrade, cancelDollTrade, rejectDollTrade } from '@/lib/doll-trade-actions';
import type { DollTradeView } from '@/lib/doll-trade';
import { useI18n } from '@/components/I18nProvider';
import { useRefreshAfterMutation } from '@/components/useRefreshAfterMutation';

function dollName(locale: string, doll: { nameEn: string; nameTh: string }) {
  return locale === 'th' ? doll.nameTh : doll.nameEn;
}

export default function DollTradeBoard({
  trades,
  currentUserId,
}: {
  trades: DollTradeView[];
  currentUserId: string;
}) {
  const { dict, t, locale, getErrorMessage } = useI18n();
  const refreshAfterMutation = useRefreshAfterMutation();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const pending = trades.filter((trade) => trade.status === 'PENDING');
  const incoming = pending.filter((trade) => trade.toUser.id === currentUserId);
  const outgoing = pending.filter((trade) => trade.fromUser.id === currentUserId);
  const recent = trades.filter((trade) => trade.status !== 'PENDING').slice(0, 6);

  if (pending.length === 0 && recent.length === 0) return null;

  const run = async (tradeId: string, action: () => Promise<void>) => {
    setBusyId(tradeId);
    setError('');
    try {
      await action();
      refreshAfterMutation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setBusyId(null);
  };

  const statusLabel = (status: DollTradeView['status']) => {
    if (status === 'ACCEPTED') return dict.family.tradeAccepted;
    if (status === 'REJECTED') return dict.family.tradeRejected;
    if (status === 'CANCELLED') return dict.family.tradeCancelled;
    return dict.family.tradePending;
  };

  return (
    <section className="glass-panel doll-trade-board">
      <h2>{dict.family.tradeRequests}</h2>
      {error ? <div className="error-banner">{error}</div> : null}

      {incoming.length > 0 ? (
        <div className="doll-trade-group">
          <h3>{dict.family.incomingTrades}</h3>
          {incoming.map((trade) => (
            <article key={trade.id} className="doll-trade-card">
              <strong>{t(dict.family.tradeFrom, { name: trade.fromUser.name })}</strong>
              <p>
                {trade.requested
                  ? t(dict.family.tradeSwap, {
                      give: dollName(locale, trade.requested),
                      get: dollName(locale, trade.offered),
                    })
                  : t(dict.family.tradeGift, { give: dollName(locale, trade.offered) })}
              </p>
              <div className="doll-trade-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busyId === trade.id}
                  onClick={() => run(trade.id, () => acceptDollTrade(trade.id))}
                >
                  {dict.family.acceptTrade}
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={busyId === trade.id}
                  onClick={() => run(trade.id, () => rejectDollTrade(trade.id))}
                >
                  {dict.family.rejectTrade}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : null}

      {outgoing.length > 0 ? (
        <div className="doll-trade-group">
          <h3>{dict.family.outgoingTrades}</h3>
          {outgoing.map((trade) => (
            <article key={trade.id} className="doll-trade-card">
              <strong>{t(dict.family.tradeTo, { name: trade.toUser.name })}</strong>
              <p>
                {trade.requested
                  ? t(dict.family.tradeSwap, {
                      give: dollName(locale, trade.offered),
                      get: dollName(locale, trade.requested),
                    })
                  : t(dict.family.tradeGift, { give: dollName(locale, trade.offered) })}
              </p>
              <button
                type="button"
                className="btn btn-outline"
                disabled={busyId === trade.id}
                onClick={() => run(trade.id, () => cancelDollTrade(trade.id))}
              >
                {dict.family.cancelTrade}
              </button>
            </article>
          ))}
        </div>
      ) : null}

      {recent.length > 0 ? (
        <div className="doll-trade-group">
          {recent.map((trade) => (
            <p key={trade.id} className="text-muted doll-trade-history">
              {trade.fromUser.name} → {trade.toUser.name} ·{' '}
              {trade.requested
                ? t(dict.family.tradeSwap, {
                    give: dollName(locale, trade.offered),
                    get: dollName(locale, trade.requested),
                  })
                : t(dict.family.tradeGift, { give: dollName(locale, trade.offered) })}{' '}
              · {statusLabel(trade.status)}
            </p>
          ))}
        </div>
      ) : null}
    </section>
  );
}
