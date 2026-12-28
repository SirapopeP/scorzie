'use client';

import { useState } from 'react';
import Modal from '@/components/Modal';
import TimePoolLiveTime from '@/components/TimePoolLiveTime';
import { useI18n } from '@/components/I18nProvider';
import { useRefreshAfterMutation } from '@/components/useRefreshAfterMutation';
import { useLiveTimePoolSeconds } from '@/components/useLiveTimePool';
import {
  adjustTimePool,
  pauseTimePool,
  startTimePool,
  updateTimePoolSettings,
} from '@/lib/time-pool-actions';
import type { TimePoolView } from '@/lib/time-pool';

export default function FamilyTimePoolPanel({
  memberName,
  pool,
}: {
  memberName: string;
  pool: TimePoolView;
}) {
  const { dict, t, getErrorMessage } = useI18n();
  const refreshAfterMutation = useRefreshAfterMutation();
  const remaining = useLiveTimePoolSeconds(pool);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [weekdayQuota, setWeekdayQuota] = useState(pool.weekdayQuotaMinutes);
  const [weekendQuota, setWeekendQuota] = useState(pool.weekendQuotaMinutes);
  const [label, setLabel] = useState(pool.label ?? '');
  const [customMinutes, setCustomMinutes] = useState(15);

  const expired = remaining <= 0;
  const running = Boolean(pool.runningSince) && !expired;
  const statusLabel = expired
    ? dict.timePool.familyExpired
    : running
      ? dict.timePool.familyRunning
      : dict.timePool.familyPaused;

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await action();
      refreshAfterMutation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setBusy(false);
  };

  const openEditor = () => {
    setWeekdayQuota(pool.weekdayQuotaMinutes);
    setWeekendQuota(pool.weekendQuotaMinutes);
    setLabel(pool.label ?? '');
    setEditing(true);
    setError('');
  };

  return (
    <div className="family-time-pool">
      <div className="family-time-pool-summary">
        <div>
          <div className="family-time-pool-time">
            <TimePoolLiveTime pool={pool} />
          </div>
          <div className={`time-pool-status${running ? ' is-running' : ''}${expired ? ' is-expired' : ''}`}>
            <span className="time-pool-status-dot" aria-hidden="true" />
            {statusLabel}
          </div>
        </div>
        <p className="text-muted family-time-pool-quota">
          {t(dict.timePool.familyQuota, {
            weekday: pool.weekdayQuotaMinutes,
            weekend: pool.weekendQuotaMinutes,
          })}
        </p>
      </div>

      {error && !editing && <div className="error-banner">{error}</div>}

      <div className="family-time-pool-actions">
        <button
          type="button"
          className="btn btn-outline"
          disabled={busy || (!running && expired)}
          onClick={() => void run(() => (running ? pauseTimePool(pool.userId) : startTimePool(pool.userId)))}
        >
          {running ? dict.timePool.pause : dict.timePool.start}
        </button>
        <button
          type="button"
          className="btn btn-outline"
          disabled={busy}
          onClick={() => void run(() => adjustTimePool(pool.userId, 15))}
        >
          {dict.timePool.addFifteen}
        </button>
        <button
          type="button"
          className="btn btn-outline"
          disabled={busy}
          onClick={() => void run(() => adjustTimePool(pool.userId, -15))}
        >
          {dict.timePool.subtractFifteen}
        </button>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={openEditor}>
          {dict.timePool.editQuota}
        </button>
      </div>

      {editing && (
        <Modal labelledBy={`time-pool-edit-${pool.userId}`} maxWidth="520px">
          <div className="modal-header">
            <h2 id={`time-pool-edit-${pool.userId}`}>{t(dict.timePool.editQuotaTitle, { name: memberName })}</h2>
            {error && (
              <div className="error-banner" style={{ marginTop: '1rem' }}>
                {error}
              </div>
            )}
          </div>
          <form
            className="modal-form"
            onSubmit={(event) => {
              event.preventDefault();
              void run(async () => {
                await updateTimePoolSettings({
                  userId: pool.userId,
                  weekdayQuotaMinutes: weekdayQuota,
                  weekendQuotaMinutes: weekendQuota,
                  label,
                });
                setEditing(false);
              });
            }}
          >
            <div className="modal-body" style={{ display: 'grid', gap: '1rem' }}>
              <p className="text-muted">{dict.timePool.quotaDeltaHint}</p>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.timePool.labelField}</label>
                <input
                  className="input-field"
                  value={label}
                  onChange={(event) => setLabel(event.target.value)}
                  placeholder={dict.timePool.defaultLabel}
                  maxLength={40}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.timePool.weekdayQuota}</label>
                <input
                  required
                  type="number"
                  min="0"
                  max="1440"
                  className="input-field"
                  value={weekdayQuota}
                  onChange={(event) => setWeekdayQuota(Number(event.target.value))}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.timePool.weekendQuota}</label>
                <input
                  required
                  type="number"
                  min="0"
                  max="1440"
                  className="input-field"
                  value={weekendQuota}
                  onChange={(event) => setWeekendQuota(Number(event.target.value))}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.timePool.customAdjust}</label>
                <div className="family-time-pool-custom">
                  <input
                    type="number"
                    min="1"
                    className="input-field"
                    value={customMinutes}
                    onChange={(event) => setCustomMinutes(Number(event.target.value))}
                  />
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={busy || customMinutes <= 0}
                    onClick={() => void run(() => adjustTimePool(pool.userId, customMinutes))}
                  >
                    {dict.timePool.addCustom}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={busy || customMinutes <= 0}
                    onClick={() => void run(() => adjustTimePool(pool.userId, -customMinutes))}
                  >
                    {dict.timePool.subtractCustom}
                  </button>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setEditing(false)}>
                {dict.common.cancel}
              </button>
              <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={busy}>
                {busy ? dict.common.saving : dict.common.save}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
