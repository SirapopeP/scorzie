import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth-actions';
import { getActiveClawPlayId, getClawCabinetState } from '@/lib/claw-actions';
import MinigamePlayClient from './MinigamePlayClient';

export const dynamic = 'force-dynamic';

export default async function MinigamePage() {
  const session = await getSession();
  if (!session) redirect('/');

  const [cabinet, activePlayId] = await Promise.all([
    getClawCabinetState(),
    getActiveClawPlayId(),
  ]);

  return (
    <MinigamePlayClient
      initialCabinet={cabinet}
      initialPoints={session.pointsBalance}
      initialPlayId={activePlayId}
    />
  );
}
