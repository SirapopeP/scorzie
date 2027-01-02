import { interpolate } from '../i18n/dictionaries';
import { parseLocale, type Locale } from '../i18n/locale';

export const PUSH_ICON_PATH = '/icons/icon-192.png';
export const PUSH_BADGE_PATH = '/icons/icon-192.png';
export const PARENT_APPROVAL_PATH = '/parent#pending-mission-approvals';

export type PushPayload = {
  title: string;
  body: string;
  icon: string;
  badge: string;
  url: string;
};

const COPY = {
  en: {
    missionSubmittedTitle: 'Mission waiting for approval',
    missionSubmittedBody: '{name} submitted “{title}”',
    missionApprovedTitle: 'Mission approved!',
    missionApprovedBody: '+{points} points',
    rewardRedeemedTitle: 'Coupon redeemed',
    rewardRedeemedBody: '{name} redeemed “{reward}”',
    rewardRedeemedTimeBody: '{name} redeemed “{reward}” (+{minutes} min when used)',
    couponUsedTitle: 'Coupon used',
    couponUsedBody: '{name} used “{reward}”',
    couponUsedTimeBody: '{name} used “{reward}” (+{minutes} min play time)',
    tradeRequestedTitle: 'Doll trade request',
    tradeRequestedBody: '{name} wants to trade for a doll',
    tradeAcceptedTitle: 'Trade accepted',
    tradeAcceptedBody: '{name} accepted your doll trade',
    tradeRejectedTitle: 'Trade declined',
    tradeRejectedBody: '{name} declined your doll trade',
    couponAvailableTitle: 'New coupon in the shop',
    couponAvailableBody: '“{reward}” is ready to redeem',
  },
  th: {
    missionSubmittedTitle: 'มีภารกิจรออนุมัติ',
    missionSubmittedBody: '{name} ส่งภารกิจ “{title}” รออนุมัติ',
    missionApprovedTitle: 'ภารกิจผ่านแล้ว!',
    missionApprovedBody: '+{points} คะแนน',
    rewardRedeemedTitle: 'มีการแลกคูปอง',
    rewardRedeemedBody: '{name} แลกคูปอง “{reward}”',
    rewardRedeemedTimeBody: '{name} แลกคูปอง “{reward}” (+{minutes} นาทีเมื่อใช้)',
    couponUsedTitle: 'มีการใช้คูปอง',
    couponUsedBody: '{name} ใช้คูปอง “{reward}”',
    couponUsedTimeBody: '{name} ใช้คูปอง “{reward}” (+{minutes} นาทีในคลังเวลา)',
    tradeRequestedTitle: 'มีคำขอแลกตุ๊กตา',
    tradeRequestedBody: '{name} ขอแลกตุ๊กตา',
    tradeAcceptedTitle: 'แลกตุ๊กตาสำเร็จ',
    tradeAcceptedBody: '{name} ตอบรับคำขอแลกตุ๊กตาแล้ว',
    tradeRejectedTitle: 'คำขอแลกถูกปฏิเสธ',
    tradeRejectedBody: '{name} ปฏิเสธคำขอแลกตุ๊กตา',
    couponAvailableTitle: 'มีคูปองใหม่ในร้าน',
    couponAvailableBody: 'แลก “{reward}” ได้แล้ว',
  },
} as const;

function payload(title: string, body: string, url: string): PushPayload {
  return {
    title,
    body,
    icon: PUSH_ICON_PATH,
    badge: PUSH_BADGE_PATH,
    url,
  };
}

export function dashboardPathForRole(role: string): string {
  return role === 'PARENT' ? '/parent' : '/child';
}

export function buildMissionSubmittedPayload(
  locale: Locale | string,
  input: { childName: string; missionTitle: string },
): PushPayload {
  const copy = COPY[parseLocale(locale)];
  return payload(
    copy.missionSubmittedTitle,
    interpolate(copy.missionSubmittedBody, {
      name: input.childName,
      title: input.missionTitle,
    }),
    PARENT_APPROVAL_PATH,
  );
}

export function buildMissionApprovedPayload(
  locale: Locale | string,
  input: { points: number; submitterRole: string },
): PushPayload {
  const copy = COPY[parseLocale(locale)];
  return payload(
    copy.missionApprovedTitle,
    interpolate(copy.missionApprovedBody, { points: input.points }),
    dashboardPathForRole(input.submitterRole),
  );
}

export function buildRewardRedeemedPayload(
  locale: Locale | string,
  input: { childName: string; rewardTitle: string; timeMinutes: number },
): PushPayload {
  const copy = COPY[parseLocale(locale)];
  const template =
    input.timeMinutes > 0 ? copy.rewardRedeemedTimeBody : copy.rewardRedeemedBody;
  return payload(
    copy.rewardRedeemedTitle,
    interpolate(template, {
      name: input.childName,
      reward: input.rewardTitle,
      minutes: input.timeMinutes,
    }),
    '/parent',
  );
}

export function familyProfilePath(userId: string): string {
  return `/family/${userId}`;
}

export function buildDollTradeRequestedPayload(
  locale: Locale | string,
  input: { fromName: string; recipientId: string },
): PushPayload {
  const copy = COPY[parseLocale(locale)];
  return payload(
    copy.tradeRequestedTitle,
    interpolate(copy.tradeRequestedBody, { name: input.fromName }),
    familyProfilePath(input.recipientId),
  );
}

export function buildDollTradeResolvedPayload(
  locale: Locale | string,
  input: { actorName: string; accepted: boolean; recipientId: string },
): PushPayload {
  const copy = COPY[parseLocale(locale)];
  return payload(
    input.accepted ? copy.tradeAcceptedTitle : copy.tradeRejectedTitle,
    interpolate(input.accepted ? copy.tradeAcceptedBody : copy.tradeRejectedBody, {
      name: input.actorName,
    }),
    familyProfilePath(input.recipientId),
  );
}

export function couponsShopPath(role: string): string {
  return role === 'PARENT' ? '/parent/rewards?tab=wallet' : '/child/rewards?tab=wallet';
}

export function buildCouponAvailablePayload(
  locale: Locale | string,
  input: { rewardTitle: string; recipientRole: string },
): PushPayload {
  const copy = COPY[parseLocale(locale)];
  return payload(
    copy.couponAvailableTitle,
    interpolate(copy.couponAvailableBody, { reward: input.rewardTitle }),
    couponsShopPath(input.recipientRole),
  );
}

export function buildCouponUsedPayload(
  locale: Locale | string,
  input: { childName: string; rewardTitle: string; timeMinutes: number },
): PushPayload {
  const copy = COPY[parseLocale(locale)];
  const template = input.timeMinutes > 0 ? copy.couponUsedTimeBody : copy.couponUsedBody;
  return payload(
    copy.couponUsedTitle,
    interpolate(template, {
      name: input.childName,
      reward: input.rewardTitle,
      minutes: input.timeMinutes,
    }),
    '/parent',
  );
}
