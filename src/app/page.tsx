import { getLoginProfiles, getSession, getSetupStatus } from '@/lib/auth-actions';
import { redirect } from 'next/navigation';
import LoginView from './LoginView';
import ThemePicker from '@/components/ThemePicker';

export default async function Home() {
  const session = await getSession();

  if (session) {
    if (session.role === 'PARENT') {
      redirect('/parent');
    } else {
      redirect('/child');
    }
  }

  const { needsSetup } = await getSetupStatus();
  const users = needsSetup ? [] : await getLoginProfiles();

  return (
    <main className="container" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1rem' }}>
      <div style={{ width: '100%', display: 'flex', justifyContent: 'flex-end' }}>
        <ThemePicker />
      </div>
      <LoginView users={users} needsSetup={needsSetup} />
    </main>
  );
}
