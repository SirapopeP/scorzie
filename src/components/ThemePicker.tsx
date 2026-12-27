'use client';

import { useEffect, useRef, useState } from 'react';
import { COLOR_MODES, THEME_OPTIONS, type ColorMode } from '@/lib/theme';
import { useTheme } from './ThemeProvider';

const MODE_LABELS: Record<ColorMode, string> = {
  LIGHT: 'Light',
  DARK: 'Dark',
  SYSTEM: 'System',
};

export default function ThemePicker({ embedded = false }: { embedded?: boolean }) {
  const { theme, colorMode, setTheme, setColorMode } = useTheme();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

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
        Theme
      </button>
      {open && (
        <div className="theme-picker-panel" role="dialog" aria-label="Theme picker">
          <div style={{ fontWeight: 700, marginBottom: '0.65rem' }}>Color theme</div>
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
                {option.label}
              </button>
            ))}
          </div>
          <div className="mode-toggle" role="group" aria-label="Light, dark, or system mode">
            {COLOR_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                className={`btn ${colorMode === mode ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setColorMode(mode)}
              >
                {MODE_LABELS[mode]}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
