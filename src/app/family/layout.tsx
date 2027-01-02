import { getSession } from '@/lib/auth-actions';
import { redirect } from 'next/navigation';
import AppShell from '@/components/AppShell';
import { getIncomingPendingTradeCount } from '@/lib/doll-trade-actions';

export default async function FamilyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session) {
    redirect('/');
  }

  const pendingTradeCount = await getIncomingPendingTradeCount();

  return (
    <AppShell
      role={session.role}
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
