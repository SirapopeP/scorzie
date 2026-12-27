'use client';

import { useEffect, useRef, useState } from 'react';
import { COLOR_MODES, THEME_OPTIONS, type ColorMode, type ThemeId } from '@/lib/theme';
import { useTheme } from './ThemeProvider';
import { useI18n } from '@/components/I18nProvider';

const THEME_LABEL_KEYS: Record<ThemeId, 'mintMatcha' | 'skyCloud' | 'warmPeach' | 'lavenderBerry' | 'oceanTeal' | 'sunnyMarigold'> = {
  'mint-matcha': 'mintMatcha',
  'sky-cloud': 'skyCloud',
  'warm-peach': 'warmPeach',
  'lavender-berry': 'lavenderBerry',
  'ocean-teal': 'oceanTeal',
  'sunny-marigold': 'sunnyMarigold',
};

export default function ThemePicker({ embedded = false }: { embedded?: boolean }) {
  const { theme, colorMode, setTheme, setColorMode } = useTheme();
  const { dict } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const modeLabels: Record<ColorMode, string> = {
    LIGHT: dict.theme.light,
    DARK: dict.theme.dark,
    SYSTEM: dict.theme.system,
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className={`theme-picker${embedded ? ' theme-picker-embedded' : ''}`} ref={rootRef}>
      <button
        type="button"
        className="btn btn-outline"
        style={{ padding: embedded ? '0.55rem 0.9rem' : '0.5rem 1rem' }}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((current) => !current)}
      >
        {dict.common.theme}
      </button>
      {open && (
        <div className="theme-picker-panel" role="dialog" aria-label={dict.theme.picker}>
          <div style={{ fontWeight: 700, marginBottom: '0.65rem' }}>{dict.theme.colorTheme}</div>
          <div className="theme-swatch-grid">
            {THEME_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className="theme-swatch"
                aria-pressed={theme === option.id}
                onClick={() => setTheme(option.id)}
              >
                <span className="theme-swatch-dots" aria-hidden="true">
                  <span style={{ background: option.swatch }} />
                  <span style={{ background: option.accent }} />
                </span>
                {dict.theme[THEME_LABEL_KEYS[option.id]]}
              </button>
            ))}
          </div>
          <div className="mode-toggle" role="group" aria-label={dict.theme.modeGroup}>
            {COLOR_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                className={`btn ${colorMode === mode ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setColorMode(mode)}
              >
                {modeLabels[mode]}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
