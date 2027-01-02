import { getSession } from '@/lib/auth-actions';
import { redirect } from 'next/navigation';
import AppShell from '@/components/AppShell';
import { loadPendingTradeCount } from '@/lib/app-shell-data';

export default async function ParentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session || session.role !== 'PARENT') {
    redirect('/');
  }

  const pendingTradeCount = await loadPendingTradeCount();

  return (
    <AppShell
      role="PARENT"
      userId={session.id}
      name={session.name}
      bio={session.bio}
      avatarConfig={session.avatarConfig}
      pointsBalance={session.pointsBalance}
      pendingTradeCount={pendingTradeCount}
    >
      {children}
    </AppShell>
  );
}
