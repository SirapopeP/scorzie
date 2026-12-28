'use client';

import { formatCountdown, type TimePoolView } from '@/lib/time-pool';
import { useLiveTimePoolSeconds } from '@/components/useLiveTimePool';

export default function TimePoolLiveTime({
  pool,
  className,
}: {
  pool: TimePoolView;
  className?: string;
}) {
  const remaining = useLiveTimePoolSeconds(pool);
  return <span className={className}>{formatCountdown(remaining)}</span>;
}
