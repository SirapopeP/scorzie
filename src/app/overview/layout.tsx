import { getSession, logoutUser } from '@/lib/auth-actions';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import ThemePicker from '@/components/ThemePicker';
import SmartPolling from '@/components/SmartPolling';

export default async function OverviewLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session) {
    redirect('/');
  }

  const isParent = session.role === 'PARENT';
  const homeHref = isParent ? '/parent' : '/child';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <SmartPolling />
      <header className="app-header">
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <h2 style={{ color: isParent ? 'var(--primary)' : 'var(--secondary)', margin: 0 }}>
            {isParent ? 'KidRewards' : '🌟 My Rewards'}
          </h2>
          <nav style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link href={homeHref} className="btn btn-outline" style={{ padding: '0.5rem 1rem' }}>Dashboard</Link>
            {isParent ? (
              <>
                <Link href="/parent/missions" className="btn btn-outline" style={{ padding: '0.5rem 1rem' }}>Missions</Link>
                <Link href="/parent/rewards" className="btn btn-outline" style={{ padding: '0.5rem 1rem' }}>Rewards</Link>
                <Link href="/parent/family" className="btn btn-outline" style={{ padding: '0.5rem 1rem' }}>Family</Link>
              </>
            ) : (
              <Link href="/child/missions" className="btn btn-outline" style={{ padding: '0.5rem 1rem' }}>Create Missions</Link>
            )}
            <Link href="/overview" className="btn btn-primary" style={{ padding: '0.5rem 1rem' }}>Overview</Link>
          </nav>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          {isParent ? (
            <span>Welcome, <strong>{session.name}</strong> · {session.pointsBalance} pts</span>
          ) : (
            <span>Hi, <strong>{session.name}</strong></span>
          )}
          <ThemePicker />
          <form action={logoutUser}>
            <button type="submit" className={`btn ${isParent ? 'btn-secondary' : 'btn-outline'}`} style={{ padding: '0.5rem 1rem' }}>Logout</button>
          </form>
        </div>
      </header>
      <main className="container" style={{ flex: 1 }}>
        {children}
      </main>
    </div>
  );
}
