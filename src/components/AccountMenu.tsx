'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import ThemePicker from '@/components/ThemePicker';
import UserAvatar from '@/components/UserAvatar';
import ProfileDialog from '@/components/ProfileDialog';
import ShareDialog from '@/components/ShareDialog';
import { logoutUser } from '@/lib/auth-actions';
import { useI18n } from '@/components/I18nProvider';

export default function AccountMenu({
  userId,
  name,
  greeting,
  bio,
  avatarConfig,
  logoutClassName,
  variant,
  role,
}: {
  userId: string;
  name: string;
  greeting: string;
  bio: string | null;
  avatarConfig: string | null;
  logoutClassName: string;
  variant: 'mobile' | 'desktop';
  role: 'PARENT' | 'CHILD';
}) {
  const { dict, t } = useI18n();
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<'profile' | 'share' | null>(null);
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

  const openDialog = (next: 'profile' | 'share') => {
    setOpen(false);
    setDialog(next);
  };

  return (
    <div className={`account-menu account-menu-${variant}`} ref={rootRef}>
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
        <UserAvatar
          config={avatarConfig}
          seed={userId}
          size={variant === 'mobile' ? 22 : 28}
          className="account-menu-avatar"
        />
        <span className="account-menu-trigger-name">{name}</span>
      </button>
      {open && (
        <div
          id={menuId}
          className="account-menu-panel"
          role="dialog"
          aria-label={dict.common.accountMenu}
        >
          <div className="account-menu-greeting">
            <UserAvatar config={avatarConfig} seed={userId} size={40} className="account-menu-avatar" />
            <div>
              <span className="account-menu-greeting-label">{greeting}</span>
              <strong>{name}</strong>
            </div>
          </div>
          <Link href="/family" className="btn btn-outline account-menu-item" onClick={() => setOpen(false)}>
            {dict.nav.family}
          </Link>
          <Link href="/minigame" className="btn btn-outline account-menu-item" onClick={() => setOpen(false)}>
            {dict.nav.minigame}
          </Link>
          {role === 'PARENT' ? (
            <Link href="/parent/minigame" className="btn btn-outline account-menu-item" onClick={() => setOpen(false)}>
              {dict.dashboard.minigameManageCta}
            </Link>
          ) : null}
          <button type="button" className="btn btn-outline account-menu-item" onClick={() => openDialog('profile')}>
            {dict.common.profile}
          </button>
          <button type="button" className="btn btn-outline account-menu-item" onClick={() => openDialog('share')}>
            {dict.common.share}
          </button>
          <ThemePicker embedded />
          <form action={logoutUser}>
            <button type="submit" className={`btn ${logoutClassName} account-menu-logout`}>
              {dict.common.logout}
            </button>
          </form>
        </div>
      )}
      {dialog === 'profile' && (
        <ProfileDialog
          userId={userId}
          name={name}
          bio={bio}
          avatarConfig={avatarConfig}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'share' && <ShareDialog onClose={() => setDialog(null)} />}
    </div>
  );
}
