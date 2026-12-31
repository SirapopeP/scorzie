import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth-actions';
import { getActiveClawPlay, getOpenClawCabinets } from '@/lib/claw-actions';
import CabinetSelectClient from './CabinetSelectClient';

export const dynamic = 'force-dynamic';

export default async function MinigamePage() {
  const session = await getSession();
  if (!session) redirect('/');

  const activePlay = await getActiveClawPlay();
  if (activePlay) {
    redirect(`/minigame/${activePlay.cabinetId}`);
  }

  const cabinets = await getOpenClawCabinets();
  return <CabinetSelectClient cabinets={cabinets} pointsBalance={session.pointsBalance} />;
}
