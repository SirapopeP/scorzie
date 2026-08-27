import { getUsers } from '@/lib/actions';
import { getSession } from '@/lib/auth-actions';
import { redirect } from 'next/navigation';
import LoginView from './LoginView';

export default async function Home() {
  const session = await getSession();
  
  if (session) {
    if (session.role === 'PARENT') {
      redirect('/parent');
    } else {
      redirect('/child');
    }
  }

  const users = await getUsers();

  return (
    <main className="container" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <LoginView users={users} />
    </main>
  );
}
