import { parseAvatarConfig, serializeAvatarConfig } from './avatar-config';
import { PROFILE_BIO_MAX_LENGTH, PROFILE_NAME_MAX_LENGTH } from './profile-limits';

export type ProfileUpdateInput = {
  name: string;
  bio?: string | null;
  avatarConfig?: string | null;
};

export type ParsedProfileUpdate = {
  name: string;
  bio: string | null;
  avatarConfig: string;
};

export function parseProfileUpdate(input: ProfileUpdateInput): ParsedProfileUpdate {
  if (typeof input.name !== 'string') {
    throw new Error('Name is required');
  }

  const name = input.name.trim();
  if (!name) {
    throw new Error('Name is required');
  }
  if (name.length > PROFILE_NAME_MAX_LENGTH) {
    throw new Error('Name must be at most 40 characters');
  }

  const bioRaw = typeof input.bio === 'string' ? input.bio.trim() : '';
  if (bioRaw.length > PROFILE_BIO_MAX_LENGTH) {
    throw new Error('Bio must be at most 160 characters');
  }

  if (typeof input.avatarConfig !== 'string') {
    throw new Error('Invalid avatar configuration');
  }

  const avatarConfig = serializeAvatarConfig(parseAvatarConfig(input.avatarConfig));

  return {
    name,
    bio: bioRaw ? bioRaw : null,
    avatarConfig,
  };
}
