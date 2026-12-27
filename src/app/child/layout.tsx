import { getSession } from '@/lib/auth-actions';
import { redirect } from 'next/navigation';
import AppShell from '@/components/AppShell';

export default async function ChildLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session || session.role !== 'CHILD') {
    redirect('/');
  }

  return (
    <AppShell role="CHILD" name={session.name} pointsBalance={session.pointsBalance}>
      {children}
    </AppShell>
  );
}
