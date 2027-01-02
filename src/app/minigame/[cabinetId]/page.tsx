import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth-actions';
import {
  getActiveClawPlay,
  getCabinetLock,
  getClawCabinetState,
  getPlayableClawCabinetState,
} from '@/lib/claw-actions';
import CabinetOccupiedClient from '../CabinetOccupiedClient';
import MinigamePlayClient from '../MinigamePlayClient';

export const dynamic = 'force-dynamic';

export default async function MinigameCabinetPage({
  params,
}: {
  params: Promise<{ cabinetId: string }>;
}) {
  const session = await getSession();
  if (!session) redirect('/');

  const { cabinetId } = await params;
  if (cabinetId === 'collection') redirect('/minigame/collection');

  const activePlay = await getActiveClawPlay();
  if (activePlay && activePlay.cabinetId !== cabinetId) {
    redirect(`/minigame/${activePlay.cabinetId}`);
  }

  let cabinet;
  try {
    cabinet =
      activePlay?.cabinetId === cabinetId
        ? await getPlayableClawCabinetState(cabinetId)
        : await getClawCabinetState(cabinetId);
  } catch {
    redirect('/minigame');
  }

  const lock = await getCabinetLock(cabinetId);
  if (lock && !lock.heldByYou) {
    return <CabinetOccupiedClient cabinetId={cabinetId} occupantName={lock.userName} />;
  }

  return (
    <MinigamePlayClient
      initialCabinet={cabinet}
      initialPoints={session.pointsBalance}
      initialPlayId={activePlay?.id ?? null}
    />
  );
}
