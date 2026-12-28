'use client';

import { useEffect, useState } from 'react';
import { pauseTimePool, settleTimePool, startTimePool } from '@/lib/time-pool-actions';
import { formatCountdown, type TimePoolView } from '@/lib/time-pool';
import { useI18n } from '@/components/I18nProvider';
import { useRefreshAfterMutation } from '@/components/useRefreshAfterMutation';
import { useLiveTimePoolSeconds } from '@/components/useLiveTimePool';

export default function TimePoolCard({
  pool,
  canControl = true,
}: {
  pool: TimePoolView;
  canControl?: boolean;
}) {
  const { dict, t, getErrorMessage } = useI18n();
  const refreshAfterMutation = useRefreshAfterMutation();
  const remaining = useLiveTimePoolSeconds(pool);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const expired = remaining <= 0;
  const running = Boolean(pool.runningSince) && !expired;
  const title = pool.label?.trim() || dict.timePool.defaultLabel;

  useEffect(() => {
    if (!pool.runningSince || remaining > 0) return;

    let cancelled = false;
    void settleTimePool(pool.userId)
      .then(() => {
        if (!cancelled) refreshAfterMutation();
      })
      .catch(() => {
        // The next poll or page load will settle the expired timer.
      });

    return () => {
      cancelled = true;
    };
  }, [pool.runningSince, pool.userId, remaining, refreshAfterMutation]);

  const handleToggle = async () => {
    if (!canControl || expired) return;
    setBusy(true);
    setError('');
    try {
      if (running) {
        await pauseTimePool(pool.userId);
      } else {
        await startTimePool(pool.userId);
      }
      refreshAfterMutation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setBusy(false);
  };

  const statusLabel = expired
    ? dict.timePool.statusExpired
    : running
      ? dict.timePool.statusRunning
      : dict.timePool.statusPaused;

  const quotaHint =
    pool.bonusSeconds > 0
      ? t(dict.timePool.quotaWithBonus, {
          quota: pool.todayQuotaMinutes,
          bonus: Math.round(pool.bonusSeconds / 60),
        })
      : t(dict.timePool.quotaOnly, { quota: pool.todayQuotaMinutes });

  return (
    <section
      className={`time-pool-card animate-fade-in${running ? ' is-running' : ''}${expired ? ' is-expired' : ''}`}
      aria-label={t(dict.timePool.cardAria, { label: title, time: formatCountdown(remaining) })}
    >
      <div className="time-pool-card-top">
        <p className="time-pool-card-label">{title}</p>
        <span className={`time-pool-status${running ? ' is-running' : ''}${expired ? ' is-expired' : ''}`}>
          <span className="time-pool-status-dot" aria-hidden="true" />
          {statusLabel}
        </span>
      </div>
      <div className="time-pool-countdown" aria-live="polite">
        {formatCountdown(remaining)}
      </div>
      <p className="time-pool-card-hint">{quotaHint}</p>
      {error && <div className="error-banner time-pool-card-error">{error}</div>}
      {canControl && (
        <button
          type="button"
          className={`btn ${running ? 'btn-outline' : 'btn-primary'} time-pool-toggle`}
          onClick={() => void handleToggle()}
          disabled={busy || expired}
        >
          {busy ? dict.common.saving : running ? dict.timePool.pause : dict.timePool.start}
        </button>
      )}
    </section>
  );
}
