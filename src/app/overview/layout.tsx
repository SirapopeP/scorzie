import { getSession } from '@/lib/auth-actions';
import { redirect } from 'next/navigation';
import AppShell from '@/components/AppShell';

export default async function OverviewLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session) {
    redirect('/');
  }

  return (
    <AppShell
      role={session.role}
      userId={session.id}
      name={session.name}
      bio={session.bio}
      avatarConfig={session.avatarConfig}
      pointsBalance={session.pointsBalance}
      highlightOverview
    >
      {children}
    </AppShell>
  );
}
