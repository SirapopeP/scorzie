import type { Viewport } from 'next';

const MOBILE_HINT = '?1';
const DESKTOP_HINT = '?0';

const IPHONE_OR_IPOD = /\b(iPhone|iPod)\b/i;
const IPAD = /\biPad\b/i;
const ANDROID = /\bAndroid\b/i;
const ANDROID_MOBILE = /\bAndroid\b.*\bMobile\b/i;
const WINDOWS_PHONE = /\b(Windows Phone|IEMobile|WPDesktop)\b/i;
const WINDOWS_DESKTOP = /\bWindows NT\b/i;
const MAC_DESKTOP = /\bMacintosh\b|\bMac OS X\b/i;
const LINUX_DESKTOP = /\bX11;\s*Linux\b/i;
const GENERIC_MOBILE = /\b(Mobile|BlackBerry|Opera Mini|Opera Mobi)\b/i;

export const MOBILE_VIEWPORT: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

// Next.js merges this with defaults (`width=device-width`, `initial-scale=1`).
// Explicitly clearing scale lets iOS Safari / Android Chrome zoom-to-fit 1200px
// and keeps pinch-to-zoom available. Desktop browsers ignore the viewport meta.
export const DESKTOP_SITE_VIEWPORT: Viewport = {
  width: 1200,
  initialScale: undefined,
  maximumScale: undefined,
  viewportFit: 'cover',
};

export function isMobileUserAgent(
  userAgent: string | null | undefined,
  secChUaMobile?: string | null,
): boolean {
  const hint = secChUaMobile?.trim();
  if (hint === MOBILE_HINT) return true;
  if (hint === DESKTOP_HINT) return false;

  const ua = userAgent?.trim() ?? '';
  if (!ua) return true;

  if (IPHONE_OR_IPOD.test(ua) || WINDOWS_PHONE.test(ua) || ANDROID_MOBILE.test(ua)) {
    return true;
  }

  if (IPAD.test(ua) || ANDROID.test(ua)) {
    return false;
  }

  if (WINDOWS_DESKTOP.test(ua) || MAC_DESKTOP.test(ua) || LINUX_DESKTOP.test(ua)) {
    return false;
  }

  if (GENERIC_MOBILE.test(ua)) {
    return true;
  }

  // Unknown clients keep the previous mobile-friendly default.
  return true;
}

export function resolveViewport(
  userAgent: string | null | undefined,
  secChUaMobile?: string | null,
): Viewport {
  return isMobileUserAgent(userAgent, secChUaMobile) ? MOBILE_VIEWPORT : DESKTOP_SITE_VIEWPORT;
}

export function formatViewportContent(viewport: Viewport): string {
  const parts: string[] = [];

  if (viewport.width != null) parts.push(`width=${viewport.width}`);
  if (viewport.initialScale != null) parts.push(`initial-scale=${viewport.initialScale}`);
  if (viewport.maximumScale != null) parts.push(`maximum-scale=${viewport.maximumScale}`);
  if (viewport.viewportFit) parts.push(`viewport-fit=${viewport.viewportFit}`);

  return parts.join(', ');
}
