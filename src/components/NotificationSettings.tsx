'use client';

import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '@/components/I18nProvider';
import {
  ensurePushServiceWorker,
  serializeBrowserSubscription,
  urlBase64ToUint8Array,
} from '@/lib/push/client';
import {
  isIosDevice,
  isStandaloneDisplay,
  resolveNotificationUiState,
  type NotificationUiState,
} from '@/lib/push/ui-state';

type PushConfigResponse = {
  configured: boolean;
  publicKey: string | null;
};

async function readPushConfig(): Promise<PushConfigResponse> {
  const response = await fetch('/api/push/config', { cache: 'no-store' });
  if (!response.ok) {
    return { configured: false, publicKey: null };
  }
  return (await response.json()) as PushConfigResponse;
}

function currentPermission(): NotificationPermission | 'unsupported' {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export default function NotificationSettings() {
  const { dict, locale } = useI18n();
  const copy = dict.profile.notifications;
  const [state, setState] = useState<NotificationUiState>('loading');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const readUiState = useCallback(async (): Promise<NotificationUiState> => {
    const config = await readPushConfig();
    const pushSupported =
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window;
    const notificationSupported = typeof Notification !== 'undefined';
    const ios = isIosDevice(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);
    const standalone = isStandaloneDisplay({
      displayModeStandalone: window.matchMedia('(display-mode: standalone)').matches,
      navigatorStandalone:
        'standalone' in navigator
          ? Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
          : false,
    });

    let subscribed = false;
    if (pushSupported) {
      const registration = await navigator.serviceWorker.getRegistration('/');
      const subscription = await registration?.pushManager.getSubscription();
      subscribed = Boolean(subscription);
    }

    return resolveNotificationUiState({
      configured: Boolean(config.configured && config.publicKey),
      pushSupported,
      notificationSupported,
      permission: currentPermission(),
      subscribed,
      ios,
      standalone,
    });
  }, []);

  const refreshState = useCallback(async () => {
    setState(await readUiState());
  }, [readUiState]);

  useEffect(() => {
    let cancelled = false;
    void readUiState().then((nextState) => {
      if (!cancelled) setState(nextState);
    });
    return () => {
      cancelled = true;
    };
  }, [readUiState]);

  const enableNotifications = async () => {
    setBusy(true);
    setError('');
    try {
      const config = await readPushConfig();
      if (!config.configured || !config.publicKey) {
        setState('unconfigured');
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        await refreshState();
        return;
      }

      const registration = await ensurePushServiceWorker();
      const existing = await registration.pushManager.getSubscription();
      const subscription =
        existing ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(config.publicKey),
        }));

      const response = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...serializeBrowserSubscription(subscription),
          locale,
        }),
      });
      if (!response.ok) {
        throw new Error(copy.enableFailed);
      }
      await refreshState();
    } catch {
      setError(copy.enableFailed);
      await refreshState();
    } finally {
      setBusy(false);
    }
  };

  const disableNotifications = async () => {
    setBusy(true);
    setError('');
    try {
      const registration = await navigator.serviceWorker.getRegistration('/');
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await fetch('/api/push/unsubscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        await subscription.unsubscribe();
      }
      await refreshState();
    } catch {
      setError(copy.disableFailed);
      await refreshState();
    } finally {
      setBusy(false);
    }
  };

  const statusText = {
    loading: dict.common.loading,
    unconfigured: copy.unconfigured,
    unsupported: copy.unsupported,
    'ios-install': copy.iosHint,
    blocked: copy.blocked,
    enabled: copy.enabled,
    disabled: copy.disabled,
  }[state];

  return (
    <section className="profile-notifications" aria-labelledby="profile-notifications-title">
      <h3 id="profile-notifications-title">{copy.title}</h3>
      <p className="profile-notifications-status" data-state={state}>
        {statusText}
      </p>
      {state === 'blocked' && <p className="profile-notifications-help">{copy.blockedHelp}</p>}
      {state === 'ios-install' && <p className="profile-notifications-help">{copy.iosHelp}</p>}
      {error && <div className="error-banner">{error}</div>}
      {(state === 'disabled' || state === 'enabled') && (
        <button
          type="button"
          className={`btn ${state === 'enabled' ? 'btn-outline' : 'btn-secondary'}`}
          disabled={busy}
          onClick={() => {
            if (state === 'enabled') {
              void disableNotifications();
              return;
            }
            void enableNotifications();
          }}
        >
          {busy ? copy.working : state === 'enabled' ? copy.disable : copy.enable}
        </button>
      )}
    </section>
  );
}
