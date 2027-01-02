'use client';

import UserAvatar from '@/components/UserAvatar';
import { useI18n } from '@/components/I18nProvider';
import {
  REWARD_AUDIENCES,
  type RewardAudience,
} from '@/lib/reward-audience';

export type CouponAudienceFamilyMember = {
  id: string;
  name: string;
  role: string;
  avatarConfig?: string | null;
};

export type CouponAudienceFormValue = {
  audience: RewardAudience;
  audienceMemberIds: string[];
};

export default function CouponAudiencePicker({
  idPrefix,
  members,
  value,
  onChange,
}: {
  idPrefix: string;
  members: CouponAudienceFamilyMember[];
  value: CouponAudienceFormValue;
  onChange: (value: CouponAudienceFormValue) => void;
}) {
  const { dict } = useI18n();

  const toggleMember = (memberId: string) => {
    const selected = value.audienceMemberIds.includes(memberId)
      ? value.audienceMemberIds.filter((id) => id !== memberId)
      : [...value.audienceMemberIds, memberId];
    onChange({ ...value, audienceMemberIds: selected });
  };

  return (
    <fieldset className="coupon-audience-picker">
      <legend>{dict.rewards.audienceLabel}</legend>
      <p className="text-muted coupon-audience-hint">{dict.rewards.audienceHint}</p>
      <div className="coupon-audience-options" role="radiogroup" aria-label={dict.rewards.audienceLabel}>
        {REWARD_AUDIENCES.map((audience) => {
          const optionId = `${idPrefix}-${audience}`;
          return (
            <label key={audience} className="coupon-audience-option" htmlFor={optionId}>
              <input
                id={optionId}
                type="radio"
                name={`${idPrefix}-audience`}
                checked={value.audience === audience}
                onChange={() =>
                  onChange({
                    audience,
                    audienceMemberIds: audience === 'SPECIFIC' ? value.audienceMemberIds : [],
                  })
                }
              />
              <span>{audienceOptionLabel(audience, dict)}</span>
            </label>
          );
        })}
      </div>
      {value.audience === 'SPECIFIC' && (
        <div className="coupon-audience-members">
          <p className="text-muted">{dict.rewards.audiencePickMembers}</p>
          <div className="coupon-audience-member-grid">
            {members.map((member) => {
              const selected = value.audienceMemberIds.includes(member.id);
              return (
                <button
                  key={member.id}
                  type="button"
                  className={`coupon-audience-member${selected ? ' is-selected' : ''}`}
                  aria-pressed={selected}
                  onClick={() => toggleMember(member.id)}
                >
                  <UserAvatar
                    config={member.avatarConfig}
                    seed={member.id}
                    size={36}
                    title={member.name}
                  />
                  <span>
                    <strong>{member.name}</strong>
                    <small>
                      {member.role === 'PARENT' ? dict.common.parent : dict.common.child}
                    </small>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </fieldset>
  );
}

function audienceOptionLabel(
  audience: RewardAudience,
  dict: ReturnType<typeof useI18n>['dict'],
) {
  if (audience === 'ALL_CHILDREN') return dict.rewards.audienceAllChildren;
  if (audience === 'ALL_PARENTS') return dict.rewards.audienceAllParents;
  if (audience === 'SPECIFIC') return dict.rewards.audienceSpecific;
  return dict.rewards.audienceEveryone;
}
