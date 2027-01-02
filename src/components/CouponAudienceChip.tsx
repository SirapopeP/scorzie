'use client';

import UserAvatar from '@/components/UserAvatar';
import { useI18n } from '@/components/I18nProvider';
import {
  normalizeRewardAudience,
  type RewardAudience,
} from '@/lib/reward-audience';

export type CouponAudienceMember = {
  userId?: string;
  user?: {
    id?: string;
    name: string;
    avatarConfig?: string | null;
  } | null;
  name?: string;
  avatarConfig?: string | null;
};

export default function CouponAudienceChip({
  audience,
  members = [],
}: {
  audience?: string | null;
  members?: CouponAudienceMember[];
}) {
  const { dict, t } = useI18n();
  const kind = normalizeRewardAudience(audience);
  const label = audienceLabel(kind, members, dict, t);

  return (
    <div className="coupon-audience-chip" title={label}>
      {kind === 'SPECIFIC' && members.length > 0 && (
        <span className="coupon-audience-avatars" aria-hidden="true">
          {members.slice(0, 4).map((member, index) => {
            const name = member.user?.name ?? member.name ?? '';
            const seed = member.user?.id ?? member.userId ?? name;
            return (
              <UserAvatar
                key={`${seed}-${index}`}
                config={member.user?.avatarConfig ?? member.avatarConfig}
                seed={seed}
                size={20}
                title={name}
              />
            );
          })}
        </span>
      )}
      <span>{label}</span>
    </div>
  );
}

function audienceLabel(
  audience: RewardAudience,
  members: CouponAudienceMember[],
  dict: ReturnType<typeof useI18n>['dict'],
  t: ReturnType<typeof useI18n>['t'],
) {
  if (audience === 'ALL_CHILDREN') return dict.rewards.audienceAllChildren;
  if (audience === 'ALL_PARENTS') return dict.rewards.audienceAllParents;
  if (audience === 'SPECIFIC') {
    const names = members
      .map((member) => member.user?.name ?? member.name ?? '')
      .filter(Boolean);
    if (names.length === 0) return dict.rewards.audienceSpecific;
    return t(dict.rewards.audienceForNames, { names: names.join(', ') });
  }
  return dict.rewards.audienceEveryone;
}
