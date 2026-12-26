'use client';

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
import { updateThemePreference } from '@/lib/actions';
import {
  COLOR_MODE_STORAGE_KEY,
  DEFAULT_COLOR_MODE,
  DEFAULT_THEME,
  THEME_STORAGE_KEY,
  isColorMode,
  isThemeId,
  resolveColorMode,
  type ColorMode,
  type ThemeId,
} from '@/lib/theme';

type ThemeSnapshot = {
  theme: ThemeId;
  colorMode: ColorMode;
};

type ThemeContextValue = ThemeSnapshot & {
  setTheme: (theme: ThemeId) => void;
  setColorMode: (mode: ColorMode) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);
const THEME_EVENT = 'kidrewards-theme-change';

function readStoredTheme(): ThemeId {
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  return isThemeId(stored) ? stored : DEFAULT_THEME;
}

function readStoredMode(): ColorMode {
  const stored = window.localStorage.getItem(COLOR_MODE_STORAGE_KEY);
  return isColorMode(stored) ? stored : DEFAULT_COLOR_MODE;
}

function applyTheme(theme: ThemeId, colorMode: ColorMode) {
  const resolved = resolveColorMode(colorMode, window.matchMedia('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  root.setAttribute('data-mode', resolved);
  root.classList.toggle('dark', resolved === 'dark');
}

function persistLocal(theme: ThemeId, colorMode: ColorMode) {
  window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, colorMode);
  window.dispatchEvent(new Event(THEME_EVENT));
}

function subscribe(onStoreChange: () => void) {
  window.addEventListener('storage', onStoreChange);
  window.addEventListener(THEME_EVENT, onStoreChange);
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', onStoreChange);
  return () => {
    window.removeEventListener('storage', onStoreChange);
    window.removeEventListener(THEME_EVENT, onStoreChange);
    media.removeEventListener('change', onStoreChange);
  };
}

function getSnapshot(): string {
  const theme = readStoredTheme();
  const colorMode = readStoredMode();
  const resolved = resolveColorMode(colorMode, window.matchMedia('(prefers-color-scheme: dark)').matches);
  return `${theme}|${colorMode}|${resolved}`;
}

function getServerSnapshot(): string {
  return `${DEFAULT_THEME}|${DEFAULT_COLOR_MODE}|light`;
}

function parseSnapshot(snapshot: string): ThemeSnapshot {
  const [theme, colorMode] = snapshot.split('|');
  return {
    theme: isThemeId(theme) ? theme : DEFAULT_THEME,
    colorMode: isColorMode(colorMode) ? colorMode : DEFAULT_COLOR_MODE,
  };
}

export function ThemeProvider({
  children,
  signedIn,
  initialTheme,
  initialColorMode,
}: {
  children: React.ReactNode;
  signedIn: boolean;
  initialTheme?: string | null;
  initialColorMode?: string | null;
}) {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const { theme, colorMode } = parseSnapshot(snapshot);

  useEffect(() => {
    if (signedIn && isThemeId(initialTheme) && isColorMode(initialColorMode)) {
      persistLocal(initialTheme, initialColorMode);
      applyTheme(initialTheme, initialColorMode);
    }
    // Apply the signed-in account preference when the session starts.
    // Later picker changes stay local until the next login or full reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  useEffect(() => {
    applyTheme(theme, colorMode);
  }, [theme, colorMode, snapshot]);

  const value = useMemo<ThemeContextValue>(() => ({
    theme,
    colorMode,
    setTheme: (nextTheme) => {
      persistLocal(nextTheme, colorMode);
      applyTheme(nextTheme, colorMode);
      if (signedIn) {
        void updateThemePreference({ theme: nextTheme, colorMode });
      }
    },
    setColorMode: (nextMode) => {
      persistLocal(theme, nextMode);
      applyTheme(theme, nextMode);
      if (signedIn) {
        void updateThemePreference({ theme, colorMode: nextMode });
      }
    },
  }), [theme, colorMode, signedIn]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
}
