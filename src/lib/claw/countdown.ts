export type ClawCountdownLabels = {
  hours: string;
  minutes: string;
  seconds: string;
  soon: string;
};

export function remainingUntilReset(resetsAt: string, nowMs: number): number {
  return new Date(resetsAt).getTime() - nowMs;
}

export function formatClawCountdown(ms: number, labels: ClawCountdownLabels): string {
  if (!Number.isFinite(ms) || ms <= 0) return labels.soon;

  const totalSeconds = Math.max(1, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const paddedMinutes = String(minutes).padStart(2, '0');
  const paddedSeconds = String(seconds).padStart(2, '0');

  if (hours <= 0) {
    return `${minutes} ${labels.minutes} ${paddedSeconds} ${labels.seconds}`;
  }

  return `${hours} ${labels.hours} ${paddedMinutes} ${labels.minutes} ${paddedSeconds} ${labels.seconds}`;
}
