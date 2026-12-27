import { getLoginProfiles, getSession, getSetupStatus } from '@/lib/auth-actions';
import { redirect } from 'next/navigation';
import LoginView from './LoginView';
import ThemePicker from '@/components/ThemePicker';
import LanguageToggle from '@/components/LanguageToggle';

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
    <main className="container login-screen">
      <div className="login-toolbar">
        <LanguageToggle />
        <ThemePicker />
      </div>
      <LoginView users={users} needsSetup={needsSetup} />
    </main>
  );
}
