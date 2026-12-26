import { getSession, logoutUser } from '@/lib/auth-actions';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import ThemePicker from '@/components/ThemePicker';
import SmartPolling from '@/components/SmartPolling';

export default async function ParentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session || session.role !== 'PARENT') {
    redirect('/');
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <SmartPolling />
      <header className="app-header">
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <h2 style={{ color: 'var(--primary)', margin: 0 }}>KidRewards</h2>
          <nav style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link href="/parent" className="btn btn-outline" style={{ padding: '0.5rem 1rem' }}>Dashboard</Link>
            <Link href="/parent/missions" className="btn btn-outline" style={{ padding: '0.5rem 1rem' }}>Missions</Link>
            <Link href="/parent/rewards" className="btn btn-outline" style={{ padding: '0.5rem 1rem' }}>Rewards</Link>
            <Link href="/parent/family" className="btn btn-outline" style={{ padding: '0.5rem 1rem' }}>Family</Link>
            <Link href="/overview" className="btn btn-outline" style={{ padding: '0.5rem 1rem' }}>Overview</Link>
          </nav>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <span>Welcome, <strong>{session.name}</strong> · {session.pointsBalance} pts</span>
          <ThemePicker />
          <form action={logoutUser}>
            <button type="submit" className="btn btn-secondary" style={{ padding: '0.5rem 1rem' }}>Logout</button>
          </form>
        </div>
      </header>
      <main className="container" style={{ flex: 1 }}>
        {children}
      </main>
    </div>
  );
}
