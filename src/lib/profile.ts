import { prisma } from './prisma';
import { parseProfileUpdate, type ProfileUpdateInput } from './profile-validation';

export { PROFILE_BIO_MAX_LENGTH, PROFILE_NAME_MAX_LENGTH } from './profile-limits';
export type { ProfileUpdateInput };

export async function applyMyProfile(userId: string, input: ProfileUpdateInput) {
  const data = parseProfileUpdate(input);
  return prisma.user.update({
    where: { id: userId },
    data,
    select: {
      id: true,
      name: true,
      bio: true,
      avatarConfig: true,
    },
  });
}
