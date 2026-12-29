export type NotificationUiState =
  | 'loading'
  | 'unconfigured'
  | 'unsupported'
  | 'ios-install'
  | 'blocked'
  | 'enabled'
  | 'disabled';

export function isIosDevice(userAgent: string, platform: string, maxTouchPoints: number): boolean {
  if (/iPad|iPhone|iPod/.test(userAgent)) return true;
  return platform === 'MacIntel' && maxTouchPoints > 1;
}

export function isStandaloneDisplay(input: {
  displayModeStandalone: boolean;
  navigatorStandalone?: boolean;
}): boolean {
  return input.displayModeStandalone || input.navigatorStandalone === true;
}

export function resolveNotificationUiState(input: {
  configured: boolean;
  pushSupported: boolean;
  notificationSupported: boolean;
  permission: NotificationPermission | 'unsupported';
  subscribed: boolean;
  ios: boolean;
  standalone: boolean;
}): NotificationUiState {
  if (!input.configured) return 'unconfigured';
  if (input.ios && !input.standalone) return 'ios-install';
  if (!input.pushSupported || !input.notificationSupported) return 'unsupported';
  if (input.permission === 'denied') return 'blocked';
  if (input.subscribed && input.permission === 'granted') return 'enabled';
  return 'disabled';
}
