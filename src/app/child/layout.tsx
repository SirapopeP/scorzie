import { getSession, logoutUser } from '@/lib/auth-actions';
import { redirect } from 'next/navigation';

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
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <header className="glass-panel" style={{ padding: '1rem', margin: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ color: 'var(--secondary)', margin: 0 }}>🌟 My Rewards</h2>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <span>Hi, <strong>{session.name}</strong></span>
          <form action={logoutUser}>
            <button type="submit" className="btn btn-outline" style={{ padding: '0.5rem 1rem' }}>Logout</button>
          </form>
        </div>
      </header>
      <main className="container" style={{ flex: 1 }}>
        {children}
      </main>
    </div>
  );
}
