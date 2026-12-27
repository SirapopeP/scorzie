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
      name={session.name}
      pointsBalance={session.pointsBalance}
      highlightOverview
    >
      {children}
    </AppShell>
  );
}
