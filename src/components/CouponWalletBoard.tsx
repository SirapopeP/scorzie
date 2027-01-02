'use client';

import { useState } from 'react';
import { markRedemptionUsed, requestRedemption } from '@/lib/actions';
import CategoryBadge from '@/components/CategoryBadge';
import CouponAudienceChip from '@/components/CouponAudienceChip';
import TimeBonusBadge from '@/components/TimeBonusBadge';
import { useI18n } from '@/components/I18nProvider';
import { useRefreshAfterMutation } from '@/components/useRefreshAfterMutation';
import { isWalletCouponReady } from '@/lib/list-tabs';

type WalletRedemption = {
  id: string;
  status: string;
  timestamp: Date | string;
  usedAt: Date | string | null;
  reward: { title: string; timeMinutes?: number };
};

type ShopReward = {
  id: string;
  title: string;
  pointsCost: number;
  timeMinutes?: number;
  category?: { slug?: string; name: string } | null;
  audience?: string | null;
  audienceMembers?: Array<{
    userId: string;
    user?: { id?: string; name: string; avatarConfig?: string | null } | null;
  }>;
};

export default function CouponWalletBoard({
  pointsBalance,
  redemptions,
  storeRewards,
}: {
  pointsBalance: number;
  redemptions: WalletRedemption[];
  storeRewards: ShopReward[];
}) {
  const { dict, t, getErrorMessage, formatDateTime } = useI18n();
  const refreshAfterMutation = useRefreshAfterMutation();
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [usingId, setUsingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const readyToUse = redemptions.filter((redemption) => isWalletCouponReady(redemption));

  const handleRedeem = async (rewardId: string) => {
    setRedeemingId(rewardId);
    setError('');
    setNotice('');
    try {
      await requestRedemption(rewardId);
      refreshAfterMutation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setRedeemingId(null);
  };

  const handleUse = async (redemptionId: string) => {
    setUsingId(redemptionId);
    setError('');
    setNotice('');
    try {
      const result = await markRedemptionUsed(redemptionId);
      if (result.addedMinutes > 0) {
        setNotice(t(dict.timePool.addedToPool, { minutes: result.addedMinutes }));
      }
      refreshAfterMutation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setUsingId(null);
  };

  return (
    <div>
      {error && (
        <div className="error-banner" style={{ marginBottom: '1.5rem' }}>
          {error}
        </div>
      )}
      {notice && (
        <div
          className="glass-panel"
          style={{
            marginBottom: '1.5rem',
            padding: '1rem 1.25rem',
            border: '1px solid var(--success)',
            color: 'var(--success)',
            fontWeight: 700,
          }}
        >
          {notice}
        </div>
      )}

      <section className="glass-panel coupon-wallet-owned" aria-labelledby="coupon-wallet-owned-title">
        <h2 id="coupon-wallet-owned-title">{dict.rewards.walletOwnedTitle}</h2>
        <p className="text-muted">{dict.dashboard.readyToUseHint}</p>
        <div className="coupon-card-grid">
          {readyToUse.length === 0 && <p className="text-muted">{dict.dashboard.noUnusedRewards}</p>}
          {readyToUse.map((redemption) => (
            <div key={redemption.id} className="glass-panel coupon-owned-card">
              <h3>{redemption.reward.title}</h3>
              <TimeBonusBadge minutes={redemption.reward.timeMinutes} />
              <div className="coupon-owned-status">{dict.dashboard.readyToUse}</div>
              <div className="text-muted" style={{ fontSize: '0.85rem' }}>
                {t(dict.dashboard.requestedAt, { datetime: formatDateTime(redemption.timestamp) })}
              </div>
              <button
                className="btn btn-secondary"
                disabled={usingId === redemption.id}
                onClick={() => handleUse(redemption.id)}
              >
                {usingId === redemption.id ? dict.common.saving : dict.dashboard.useCoupon}
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="coupon-wallet-shop" aria-labelledby="coupon-wallet-shop-title">
        <h2 id="coupon-wallet-shop-title">{dict.rewards.walletShopTitle}</h2>
        <p className="text-muted">{dict.rewards.walletShopHint}</p>
        <div className="coupon-card-grid">
          {storeRewards.length === 0 && <p className="text-muted">{dict.dashboard.noRewardsYet}</p>}
          {storeRewards.map((reward) => (
            <div key={reward.id} className="glass-panel coupon-shop-card">
              <h3>{reward.title}</h3>
              <CategoryBadge category={reward.category} />
              <CouponAudienceChip audience={reward.audience} members={reward.audienceMembers} />
              <div className="coupon-shop-cost">
                {reward.pointsCost} {dict.common.pts}
              </div>
              <TimeBonusBadge minutes={reward.timeMinutes} />
              <button
                className="btn btn-secondary"
                disabled={pointsBalance < reward.pointsCost || redeemingId === reward.id}
                onClick={() => handleRedeem(reward.id)}
              >
                {redeemingId === reward.id ? dict.dashboard.requesting : dict.dashboard.redeem}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
