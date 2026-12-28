'use client';

import { useI18n } from '@/components/I18nProvider';

export default function TimeBonusBadge({ minutes }: { minutes?: number | null }) {
  const { dict, t } = useI18n();
  if (!minutes || minutes <= 0) return null;

  return (
    <span className="time-bonus-badge">
      {t(dict.timePool.bonusBadge, { minutes })}
    </span>
  );
}
