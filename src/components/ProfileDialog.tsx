'use client';

import { useId, useState } from 'react';
import Modal from '@/components/Modal';
import AvatarCustomizer from '@/components/AvatarCustomizer';
import NotificationSettings from '@/components/NotificationSettings';
import { useI18n } from '@/components/I18nProvider';
import { useRefreshAfterMutation } from '@/components/useRefreshAfterMutation';
import { updateMyProfile } from '@/lib/actions';
import {
  resolveAvatarConfig,
  serializeAvatarConfig,
  type AvatarConfig,
} from '@/lib/avatar-config';
import { PROFILE_BIO_MAX_LENGTH, PROFILE_NAME_MAX_LENGTH } from '@/lib/profile-limits';

export default function ProfileDialog({
  userId,
  name,
  bio,
  avatarConfig,
  onClose,
}: {
  userId: string;
  name: string;
  bio: string | null;
  avatarConfig: string | null;
  onClose: () => void;
}) {
  const { dict, t, getErrorMessage } = useI18n();
  const refreshAfterMutation = useRefreshAfterMutation();
  const titleId = useId();
  const [editName, setEditName] = useState(name);
  const [editBio, setEditBio] = useState(bio ?? '');
  const [avatar, setAvatar] = useState<AvatarConfig>(() => resolveAvatarConfig(avatarConfig, userId));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      await updateMyProfile({
        name: editName,
        bio: editBio,
        avatarConfig: serializeAvatarConfig(avatar),
      });
      refreshAfterMutation();
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
      setLoading(false);
    }
  };

  return (
    <Modal labelledBy={titleId} maxWidth="520px">
      <div className="modal-header">
        <h2 id={titleId}>{dict.profile.title}</h2>
      </div>
      <form className="modal-form" onSubmit={handleSave}>
        <div className="modal-body profile-dialog-body">
          {error && <div className="error-banner">{error}</div>}
          <AvatarCustomizer value={avatar} onChange={setAvatar} />
          <div>
            <label htmlFor="profile-name" style={{ display: 'block', marginBottom: '0.5rem' }}>
              {dict.profile.name}
            </label>
            <input
              id="profile-name"
              required
              maxLength={PROFILE_NAME_MAX_LENGTH}
              className="input-field"
              value={editName}
              onChange={(event) => setEditName(event.target.value)}
            />
          </div>
          <div>
            <label htmlFor="profile-bio" style={{ display: 'block', marginBottom: '0.5rem' }}>
              {dict.profile.bio}
            </label>
            <textarea
              id="profile-bio"
              className="input-field"
              rows={3}
              maxLength={PROFILE_BIO_MAX_LENGTH}
              value={editBio}
              onChange={(event) => setEditBio(event.target.value)}
              placeholder={dict.profile.bioPlaceholder}
            />
            <div className="profile-bio-counter">
              {t(dict.profile.bioCount, { count: editBio.length, max: PROFILE_BIO_MAX_LENGTH })}
            </div>
          </div>
          <NotificationSettings />
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={onClose}>
            {dict.common.cancel}
          </button>
          <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={loading}>
            {loading ? dict.common.saving : dict.common.save}
          </button>
        </div>
      </form>
    </Modal>
  );
}
