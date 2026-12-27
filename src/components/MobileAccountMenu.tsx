'use client';

import { useEffect, useId, useRef, useState } from 'react';
import ThemePicker from '@/components/ThemePicker';
import { logoutUser } from '@/lib/auth-actions';
import { useI18n } from '@/components/I18nProvider';

export default function MobileAccountMenu({
  name,
  greeting,
  logoutClassName,
}: {
  name: string;
  greeting: string;
  logoutClassName: string;
}) {
  const { dict, t } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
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
    <div className="account-menu" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className="account-menu-trigger"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={menuId}
        aria-label={t(dict.common.accountMenuFor, { name })}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="account-menu-trigger-name">{name}</span>
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="8" r="3.2" />
          <path d="M5.5 19c.8-3.2 3.2-5 6.5-5s5.7 1.8 6.5 5" />
        </svg>
      </button>
      {open && (
        <div
          id={menuId}
          className="account-menu-panel"
          role="dialog"
          aria-label={dict.common.accountMenu}
        >
          <div className="account-menu-greeting">
            <span className="account-menu-greeting-label">{greeting}</span>
            <strong>{name}</strong>
          </div>
          <ThemePicker embedded />
          <form action={logoutUser}>
            <button type="submit" className={`btn ${logoutClassName} account-menu-logout`}>
              {dict.common.logout}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
