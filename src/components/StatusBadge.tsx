type StatusTone = 'approved' | 'rejected' | 'pending' | 'neutral';

function toneForStatus(status: string): StatusTone {
  const normalized = status.trim().toUpperCase();
  if (
    normalized === 'APPROVED' ||
    normalized === 'COMPLETED' ||
    normalized === 'COMPLETED TODAY' ||
    normalized === 'READY TO USE' ||
    normalized === 'AVAILABLE' ||
    normalized === 'USED'
  ) {
    return 'approved';
  }
  if (normalized === 'REJECTED') return 'rejected';
  if (normalized === 'PENDING' || normalized === 'PENDING APPROVAL') return 'pending';
  return 'neutral';
}

export default function StatusBadge({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  const tone = toneForStatus(status);
  return <span className={`status-badge status-badge-${tone}`}>{label ?? status}</span>;
}
